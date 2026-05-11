'use strict';

/* ============================================================
   PURE UTILITY FUNCTIONS
   Exported via module.exports for Jest unit testing.
   ============================================================ */

function validateTask(title) {
  if (title === null || title === undefined || typeof title !== 'string') {
    return { valid: false, error: 'Title is required' };
  }
  var trimmed = title.trim();
  if (trimmed.length === 0) {
    return { valid: false, error: 'Title cannot be empty' };
  }
  if (trimmed.length > 200) {
    return { valid: false, error: 'Title must be 200 characters or less' };
  }
  return { valid: true, error: null };
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    var date = new Date(dateStr);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch (_) {
    return '';
  }
}

function filterTasks(tasks, filter) {
  if (!Array.isArray(tasks)) return [];
  if (filter === 'completed') return tasks.filter(function (t) { return t.completed; });
  if (filter === 'pending')   return tasks.filter(function (t) { return !t.completed; });
  return tasks.slice();
}

function sortTasks(tasks) {
  if (!Array.isArray(tasks)) return [];
  return tasks.slice().sort(function (a, b) {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    var da = a.created_at ? new Date(a.created_at).getTime() : 0;
    var db = b.created_at ? new Date(b.created_at).getTime() : 0;
    return db - da;
  });
}

function createTaskPayload(title, description) {
  return {
    title:       (title       || '').trim(),
    description: (description || '').trim() || null,
    completed:   false,
  };
}

function isTaskComplete(task) {
  return !!(task && task.completed);
}

function getCompletedCount(tasks) {
  if (!Array.isArray(tasks)) return 0;
  return tasks.filter(function (t) { return t.completed; }).length;
}

function getPendingCount(tasks) {
  if (!Array.isArray(tasks)) return 0;
  return tasks.filter(function (t) { return !t.completed; }).length;
}

function truncateText(text, maxLength) {
  if (!text || typeof text !== 'string') return '';
  if (typeof maxLength !== 'number' || maxLength <= 0) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
}

function generateTempId() {
  return 'temp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
}

function getFilterLabel(filter, total, completedCount, pendingCount) {
  if (filter === 'all')       return 'All (' + total + ')';
  if (filter === 'completed') return 'Completed (' + completedCount + ')';
  if (filter === 'pending')   return 'Pending (' + pendingCount + ')';
  return filter;
}

/* ============================================================
   API LAYER
   Communicates with the FastAPI backend at API_BASE.
   ============================================================ */

var API_BASE = 'http://localhost:8000';

function apiRequest(endpoint, options) {
  var url  = API_BASE + endpoint;
  var opts = Object.assign({ headers: { 'Content-Type': 'application/json' } }, options || {});

  return fetch(url, opts).then(function (res) {
    if (!res.ok) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        throw new Error(data.detail || 'HTTP ' + res.status + ': ' + res.statusText);
      });
    }
    if (res.status === 204) return null;
    return res.json();
  });
}

function apiFetchTasks() {
  return apiRequest('/tasks');
}

function apiCreateTask(payload) {
  return apiRequest('/tasks', { method: 'POST', body: JSON.stringify(payload) });
}

function apiUpdateTask(id, payload) {
  return apiRequest('/tasks/' + id, { method: 'PUT', body: JSON.stringify(payload) });
}

function apiDeleteTask(id) {
  return apiRequest('/tasks/' + id, { method: 'DELETE' });
}

/* ============================================================
   REACT APPLICATION
   Wrapped in an IIFE so that missing React in Jest does not
   throw on import — only pure functions above are tested.
   ============================================================ */

(function () {
  if (typeof React === 'undefined' || typeof ReactDOM === 'undefined') return;

  var useState  = React.useState;
  var useEffect = React.useEffect;
  var useRef    = React.useRef;
  var h         = React.createElement;

  /* ----------------------------------------------------------
     TaskForm — add-task form at the top of the page
     ---------------------------------------------------------- */
  function TaskForm(props) {
    var onAdd = props.onAdd;

    var titleRef = useRef(null);

    var formState    = useState({ title: '', description: '', error: '', submitting: false });
    var form         = formState[0];
    var setForm      = formState[1];

    function setField(key, value) {
      setForm(function (f) {
        var next = {};
        next.title       = f.title;
        next.description = f.description;
        next.error       = key === 'error' ? value : '';
        next.submitting  = f.submitting;
        next[key]        = value;
        return next;
      });
    }

    function handleSubmit(e) {
      e.preventDefault();
      var v = validateTask(form.title);
      if (!v.valid) { setField('error', v.error); return; }

      setForm(function (f) {
        return { title: f.title, description: f.description, error: '', submitting: true };
      });

      Promise.resolve(onAdd(form.title, form.description)).then(function (ok) {
        if (ok !== false) {
          setForm({ title: '', description: '', error: '', submitting: false });
          if (titleRef.current) titleRef.current.focus();
        } else {
          setForm(function (f) {
            return { title: f.title, description: f.description, error: '', submitting: false };
          });
        }
      });
    }

    return h('form', { className: 'task-form', onSubmit: handleSubmit },
      h('div', { className: 'task-form__row' },
        h('input', {
          ref:         titleRef,
          className:   'task-form__input' + (form.error ? ' task-form__input--error' : ''),
          type:        'text',
          placeholder: 'What needs to be done?',
          value:       form.title,
          maxLength:   200,
          disabled:    form.submitting,
          autoFocus:   true,
          onChange:    function (e) { setField('title', e.target.value); },
        }),
        h('button', {
          className: 'btn btn--primary',
          type:      'submit',
          disabled:  form.submitting || !form.title.trim(),
        }, form.submitting ? 'Adding…' : 'Add Task')
      ),
      h('textarea', {
        className:   'task-form__textarea',
        placeholder: 'Description (optional)',
        value:       form.description,
        rows:        2,
        disabled:    form.submitting,
        onChange:    function (e) { setField('description', e.target.value); },
      }),
      form.error ? h('p', { className: 'task-form__error' }, form.error) : null
    );
  }

  /* ----------------------------------------------------------
     FilterBar — All / Pending / Completed tabs
     ---------------------------------------------------------- */
  function FilterBar(props) {
    var filter         = props.filter;
    var onChange       = props.onChange;
    var total          = props.total;
    var completedCount = props.completedCount;
    var pendingCount   = props.pendingCount;

    var tabs = [
      { key: 'all',       label: 'All',       count: total },
      { key: 'pending',   label: 'Pending',   count: pendingCount },
      { key: 'completed', label: 'Completed', count: completedCount },
    ];

    return h('div', { className: 'filter-bar' },
      tabs.map(function (tab) {
        var active = filter === tab.key;
        return h('button', {
          key:       tab.key,
          className: 'filter-bar__btn' + (active ? ' filter-bar__btn--active' : ''),
          onClick:   function () { onChange(tab.key); },
        },
          tab.label,
          ' ',
          h('span', { className: 'filter-bar__count' }, tab.count)
        );
      })
    );
  }

  /* ----------------------------------------------------------
     EditForm — inline editing of an existing task
     ---------------------------------------------------------- */
  function EditForm(props) {
    var task        = props.task;
    var onUpdate    = props.onUpdate;
    var onCancel    = props.onCancelEdit;

    var formState = useState({ title: task.title || '', description: task.description || '', error: '' });
    var form      = formState[0];
    var setForm   = formState[1];

    function handleSubmit(e) {
      e.preventDefault();
      var v = validateTask(form.title);
      if (!v.valid) {
        setForm(function (f) { return { title: f.title, description: f.description, error: v.error }; });
        return;
      }
      onUpdate(task.id, form.title, form.description);
    }

    return h('form', { className: 'edit-form', onSubmit: handleSubmit },
      h('input', {
        className: 'edit-form__input' + (form.error ? ' edit-form__input--error' : ''),
        type:      'text',
        value:     form.title,
        maxLength: 200,
        autoFocus: true,
        onChange:  function (e) {
          setForm(function (f) { return { title: e.target.value, description: f.description, error: '' }; });
        },
      }),
      h('textarea', {
        className:   'edit-form__textarea',
        placeholder: 'Description (optional)',
        value:       form.description,
        rows:        2,
        onChange:    function (e) {
          setForm(function (f) { return { title: f.title, description: e.target.value, error: '' }; });
        },
      }),
      form.error ? h('p', { className: 'edit-form__error' }, form.error) : null,
      h('div', { className: 'edit-form__actions' },
        h('button', { className: 'btn btn--primary btn--sm', type: 'submit' }, 'Save'),
        h('button', { className: 'btn btn--ghost btn--sm', type: 'button', onClick: onCancel }, 'Cancel')
      )
    );
  }

  /* ----------------------------------------------------------
     TaskItem — single row in the list
     ---------------------------------------------------------- */
  function TaskItem(props) {
    var task        = props.task;
    var isEditing   = props.isEditing;
    var onToggle    = props.onToggle;
    var onDelete    = props.onDelete;
    var onEdit      = props.onEdit;
    var onUpdate    = props.onUpdate;
    var onCancelEdit = props.onCancelEdit;

    var expandState = useState(false);
    var expanded    = expandState[0];
    var setExpanded = expandState[1];

    if (isEditing) {
      return h('li', { className: 'task-item task-item--editing' },
        h(EditForm, { task: task, onUpdate: onUpdate, onCancelEdit: onCancelEdit })
      );
    }

    var hasDesc = task.description && task.description.trim().length > 0;
    var isTemp  = !!task._temp;

    var itemClass = 'task-item'
      + (task.completed ? ' task-item--completed' : '')
      + (isTemp ? ' task-item--temp' : '');

    return h('li', { className: itemClass },
      h('div', { className: 'task-item__main' },

        /* Checkbox */
        h('button', {
          className:  'task-item__checkbox' + (task.completed ? ' task-item__checkbox--checked' : ''),
          onClick:    function () { if (!isTemp) onToggle(task); },
          disabled:   isTemp,
          'aria-label': task.completed ? 'Mark as pending' : 'Mark as completed',
        },
          task.completed
            ? h('svg', { viewBox: '0 0 12 10', className: 'check-icon' },
                h('polyline', { points: '1,5 4,9 11,1' })
              )
            : null
        ),

        /* Content */
        h('div', { className: 'task-item__content' },
          h('span', { className: 'task-item__title' }, task.title),

          hasDesc
            ? h('button', {
                className: 'task-item__expand-btn',
                onClick:   function () { setExpanded(function (v) { return !v; }); },
              }, expanded ? '▲ Hide details' : '▼ Show details')
            : null,

          expanded && hasDesc
            ? h('p', { className: 'task-item__description' }, task.description)
            : null,

          task.created_at
            ? h('span', { className: 'task-item__date' }, formatDate(task.created_at))
            : null
        ),

        /* Action buttons */
        h('div', { className: 'task-item__actions' },
          !isTemp ? h('button', {
            className:   'btn btn--ghost btn--sm btn--icon',
            onClick:     function () { onEdit(task); },
            title:       'Edit',
            'aria-label': 'Edit task',
          },
            h('svg', { viewBox: '0 0 24 24', className: 'icon' },
              h('path', { d: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7' }),
              h('path', { d: 'M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z' })
            )
          ) : null,

          !isTemp ? h('button', {
            className:   'btn btn--danger btn--sm btn--icon',
            onClick:     function () { onDelete(task.id); },
            title:       'Delete',
            'aria-label': 'Delete task',
          },
            h('svg', { viewBox: '0 0 24 24', className: 'icon' },
              h('polyline', { points: '3,6 5,6 21,6' }),
              h('path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' })
            )
          ) : null
        )
      )
    );
  }

  /* ----------------------------------------------------------
     TaskList — renders the filtered+sorted task array
     ---------------------------------------------------------- */
  function TaskList(props) {
    var tasks        = props.tasks;
    var editingTask  = props.editingTask;
    var onToggle     = props.onToggle;
    var onDelete     = props.onDelete;
    var onEdit       = props.onEdit;
    var onUpdate     = props.onUpdate;
    var onCancelEdit = props.onCancelEdit;

    if (tasks.length === 0) {
      return h('div', { className: 'empty-state' },
        h('span', { className: 'empty-state__icon' }, '📝'),
        h('p', { className: 'empty-state__text' }, 'No tasks here. Add one above!')
      );
    }

    return h('ul', { className: 'task-list' },
      tasks.map(function (task) {
        return h(TaskItem, {
          key:         task.id,
          task:        task,
          isEditing:   editingTask && editingTask.id === task.id,
          onToggle:    onToggle,
          onDelete:    onDelete,
          onEdit:      onEdit,
          onUpdate:    onUpdate,
          onCancelEdit: onCancelEdit,
        });
      })
    );
  }

  /* ----------------------------------------------------------
     Notification toast (auto-dismisses after 3 s)
     ---------------------------------------------------------- */
  function Notification(props) {
    var notif = props.notification;
    if (!notif) return null;
    return h('div', { className: 'notification notification--' + notif.type }, notif.message);
  }

  /* ----------------------------------------------------------
     App — root component; owns all state
     ---------------------------------------------------------- */
  function App() {
    var tasksS   = useState([]);    var tasks    = tasksS[0];   var setTasks    = tasksS[1];
    var loadingS = useState(true);  var loading  = loadingS[0]; var setLoading  = loadingS[1];
    var errorS   = useState(null);  var error    = errorS[0];   var setError    = errorS[1];
    var filterS  = useState('all'); var filter   = filterS[0];  var setFilter   = filterS[1];
    var editS    = useState(null);  var editing  = editS[0];    var setEditing  = editS[1];
    var notifS   = useState(null);  var notif    = notifS[0];   var setNotif    = notifS[1];

    var notifTimer = useRef(null);

    useEffect(function () { loadTasks(); }, []);

    function showNotif(message, type) {
      if (notifTimer.current) clearTimeout(notifTimer.current);
      setNotif({ message: message, type: type || 'info' });
      notifTimer.current = setTimeout(function () { setNotif(null); }, 3000);
    }

    /* --- Data loading --- */
    function loadTasks() {
      setLoading(true);
      setError(null);
      apiFetchTasks()
        .then(function (data) { setTasks(Array.isArray(data) ? data : []); setLoading(false); })
        .catch(function (e)   { setError(e.message || 'Unknown error'); setLoading(false); });
    }

    /* --- Optimistic add --- */
    function handleAdd(title, description) {
      var v = validateTask(title);
      if (!v.valid) { showNotif(v.error, 'error'); return Promise.resolve(false); }

      var payload = createTaskPayload(title, description);
      var tempId  = generateTempId();
      var tempTask = Object.assign({}, payload, {
        id:         tempId,
        created_at: new Date().toISOString(),
        _temp:      true,
      });

      setTasks(function (prev) { return [tempTask].concat(prev); });

      return apiCreateTask(payload)
        .then(function (saved) {
          setTasks(function (prev) {
            return prev.map(function (t) { return t.id === tempId ? saved : t; });
          });
          showNotif('Task added!', 'success');
          return true;
        })
        .catch(function (e) {
          setTasks(function (prev) { return prev.filter(function (t) { return t.id !== tempId; }); });
          showNotif('Add failed: ' + e.message, 'error');
          return false;
        });
    }

    /* --- Optimistic delete --- */
    function handleDelete(id) {
      var original = tasks.find(function (t) { return t.id === id; });
      setTasks(function (prev) { return prev.filter(function (t) { return t.id !== id; }); });

      apiDeleteTask(id)
        .then(function ()  { showNotif('Task deleted.', 'success'); })
        .catch(function (e) {
          if (original) {
            setTasks(function (prev) {
              return prev.concat([original]).sort(function (a, b) {
                return new Date(b.created_at || 0) - new Date(a.created_at || 0);
              });
            });
          }
          showNotif('Delete failed: ' + e.message, 'error');
        });
    }

    /* --- Optimistic toggle --- */
    function handleToggle(task) {
      var toggled = Object.assign({}, task, { completed: !task.completed });
      setTasks(function (prev) {
        return prev.map(function (t) { return t.id === task.id ? toggled : t; });
      });

      apiUpdateTask(task.id, toggled)
        .then(function (saved) {
          setTasks(function (prev) {
            return prev.map(function (t) { return t.id === task.id ? saved : t; });
          });
        })
        .catch(function (e) {
          setTasks(function (prev) {
            return prev.map(function (t) { return t.id === task.id ? task : t; });
          });
          showNotif('Update failed: ' + e.message, 'error');
        });
    }

    /* --- Optimistic update --- */
    function handleUpdate(id, title, description) {
      var v = validateTask(title);
      if (!v.valid) { showNotif(v.error, 'error'); return false; }

      var original = tasks.find(function (t) { return t.id === id; });
      var updated  = Object.assign({}, original, {
        title:       title.trim(),
        description: (description || '').trim() || null,
      });

      setTasks(function (prev) { return prev.map(function (t) { return t.id === id ? updated : t; }); });
      setEditing(null);

      apiUpdateTask(id, updated)
        .then(function (saved) {
          setTasks(function (prev) { return prev.map(function (t) { return t.id === id ? saved : t; }); });
          showNotif('Task updated!', 'success');
        })
        .catch(function (e) {
          setTasks(function (prev) { return prev.map(function (t) { return t.id === id ? original : t; }); });
          showNotif('Update failed: ' + e.message, 'error');
        });

      return true;
    }

    var visible        = sortTasks(filterTasks(tasks, filter));
    var completedCount = getCompletedCount(tasks);
    var pendingCount   = getPendingCount(tasks);

    return h('div', { className: 'app' },

      h(Notification, { notification: notif }),

      /* Header */
      h('header', { className: 'header' },
        h('div', { className: 'header__inner' },
          h('div', { className: 'header__brand' },
            h('div', { className: 'header__logo' }, '✓'),
            h('h1', { className: 'header__title' }, 'Todo App')
          ),
          h('div', { className: 'header__stats' },
            h('span', { className: 'stat stat--pending' }, pendingCount + ' pending'),
            h('span', { className: 'stat stat--done' },    completedCount + ' done')
          )
        )
      ),

      /* Main */
      h('main', { className: 'main' },
        h('div', { className: 'container' },
          h(TaskForm, { onAdd: handleAdd }),

          tasks.length > 0
            ? h(FilterBar, {
                filter:         filter,
                onChange:       setFilter,
                total:          tasks.length,
                completedCount: completedCount,
                pendingCount:   pendingCount,
              })
            : null,

          loading
            ? h('div', { className: 'loading-state' },
                h('div', { className: 'spinner' }),
                h('p', null, 'Loading tasks…')
              )
            : error
              ? h('div', { className: 'error-state' },
                  h('div', { className: 'error-state__icon' }, '⚠'),
                  h('p',   { className: 'error-state__title' }, 'Could not reach the backend'),
                  h('p',   { className: 'error-state__detail' }, error),
                  h('p',   { className: 'error-state__hint' },
                    'Make sure FastAPI is running at ' + API_BASE),
                  h('button', { className: 'btn btn--primary', onClick: loadTasks }, 'Retry')
                )
              : h(TaskList, {
                  tasks:        visible,
                  editingTask:  editing,
                  onToggle:     handleToggle,
                  onDelete:     handleDelete,
                  onEdit:       setEditing,
                  onUpdate:     handleUpdate,
                  onCancelEdit: function () { setEditing(null); },
                })
        )
      ),

      /* Footer */
      h('footer', { className: 'footer' },
        h('p', null, 'FastAPI + React · Todo App')
      )
    );
  }

  ReactDOM.render(h(App, null), document.getElementById('root'));
}());

/* ============================================================
   EXPORTS FOR JEST UNIT TESTING
   ============================================================ */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    validateTask:    validateTask,
    formatDate:      formatDate,
    filterTasks:     filterTasks,
    sortTasks:       sortTasks,
    createTaskPayload: createTaskPayload,
    isTaskComplete:  isTaskComplete,
    getCompletedCount: getCompletedCount,
    getPendingCount: getPendingCount,
    truncateText:    truncateText,
    generateTempId:  generateTempId,
    getFilterLabel:  getFilterLabel,
  };
}
