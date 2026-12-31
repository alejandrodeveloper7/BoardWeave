// Every text of the interface, in English and Spanish. Both languages must have the same keys (tests check it).
export const LANGS = ['en', 'es'];

const TEXTS = {
  en: {
    now: (n) => `Now (${n})`, backToBoards: 'Back to boards',
    arrange: 'Arrange', arrangeTip: 'Place the boards from left to right, following their links',
    undo: 'Undo', undoTip: 'Undo (Ctrl+Z). Redo with Ctrl+Y', language: 'Language', more: 'More options',
    saveCopy: 'Save a copy…', addCopy: 'Add workstreams from a copy…', addExamples: 'Add the examples',
    helpTitle: 'How it works',
    help: [
      ['Double-click the background', 'Create a board'],
      ['Double-click a text', 'Edit it'],
      ['Right-click a task', 'Add subtasks, one after another'],
      ['Drag a task or a subtask', 'Change its order, or take it to another place'],
      ['Drag a workstream', 'Change its order'],
      ['Shift and drag, or Shift and click', 'Select several boards, to move them together'],
      ['Hover over a task or a board title', 'See its lines'],
      ['Drag a lilac dot', 'Link a workstream, board, task or subtask to whatever has to wait for it'],
      ['Click a padlock', 'See or remove what blocks it'],
      ['Arrow on the left of a board', 'Its ideas'],
      ['Drag the edge of a column', 'Change its width; double-click to fit the text'],
      ['Mouse wheel, or drag the background', 'Zoom, or move around'],
      ['Ctrl+Z, Ctrl+Y', 'Undo, redo'],
    ],
    empty: 'Double-click anywhere to create a board',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Show all',

    newStream: 'New workstream', streamActions: 'Workstream actions', deleteStream: 'Delete workstream',
    renameTip: 'Double-click to rename', rename: 'Rename',
    newBoard: 'New board', boardActions: 'Board actions', deleteBoard: 'Delete board', fitColumns: 'Fit columns to their text',
    columnTip: 'Drag to change the width. Double-click to fit the text',
    done: 'Done', todo: 'To do', doing: 'In progress',
    addTask: 'Add a task', addTaskTo: (b) => `Add a task to ${b}`, taskActions: 'Task actions', deleteTask: 'Delete task',
    addSub: 'Add subtask', newSub: 'New subtask', deleteSub: 'Delete subtask',
    dotTip: 'Drag onto whatever has to wait for this',
    markDone: (x) => `Mark as done: ${x}`, markOpen: (x) => `Mark as not done: ${x}`, editText: 'Edit text',
    comment: 'Comment', addComment: 'Add comment', editComment: 'Edit comment',
    save: 'Save', cancel: 'Cancel', remove: 'Remove', add: 'Add', close: 'Close',

    ideas: 'Ideas', showIdeas: 'Ideas for this board', hideIdeas: 'Hide the ideas', ideasOf: (b, n) => `Ideas of ${b}: ${n}`,
    addIdea: 'Add an idea', addIdeaTo: (b) => `Add an idea to ${b}`, ideaActions: 'Idea actions', deleteIdea: 'Delete idea',
    toTask: 'Turn into a task', toIdea: 'Move to ideas',
    useNotes: 'Use for notes', useTasks: 'Use for tasks', notesHint: 'Write here…', usualNames: 'Use the usual column names',

    blocked: 'Blocked', waiting: 'Waiting', nBlocked: (n) => `${n} blocked`, nWaiting: (n) => `${n} waiting`,
    count: (a, b) => `${a} of ${b}`,
    lockTip: 'See or remove what blocks it', clockTip: 'See or end the wait',
    waitsFor: (x) => `Waiting for: ${x}`, waitFor: 'Wait for someone', waitQuestion: 'Who or what are you waiting for?',
    stopWaiting: (x) => `No longer waiting for: ${x}`, unlink: (x) => `Stop waiting for: ${x}`, removeLinks: 'Remove links…',
    stillBlocked: (x) => `Still blocked. It waits for: ${x}`, unblocked: (x) => `Unblocked: ${x}`,
    boardBlocked: 'Blocked', moveTo: 'Move to another workstream…', toNewStream: 'New workstream…', boardsMoved: (n, s) => (n === 1 ? `Board moved to ${s}.` : `${n} boards moved to ${s}.`),
    color: 'Color…', usualColor: 'Usual color', gray: 'Gray', violet: 'Violet', pink: 'Pink', orange: 'Orange', yellow: 'Yellow', green: 'Green', teal: 'Teal', blue: 'Blue',
    onOpening: 'Show when the app opens', notOnOpening: 'Do not show when the app opens', opens: 'On opening',
    linksLost: (n) => (n === 1 ? '1 link that no longer fits was removed.' : `${n} links that no longer fit were removed.`),
    linkOwn: 'They already go together: one is inside the other.', linkLinked: 'They are already linked.',
    linkLoop: 'That would be a loop: each one would wait for the other.',

    nowTitle: 'What you can do now', nowStuck: 'Everything left is waiting for something', nowDone: 'All done', nowEmpty: 'No tasks yet',
    subsDone: (a, b) => `${a} of ${b} subtasks done`, unlocks: (n, x) => `Unblocks ${n}: ${x}`,
    start: 'Start', waitingTitle: 'Waiting for someone', arrived: 'Done waiting',

    streamDeleted: 'Workstream deleted. Undo brings it back.', boardDeleted: 'Board deleted. Undo brings it back.', taskDeleted: 'Task deleted. Undo brings it back.', ideaDeleted: 'Idea deleted. Undo brings it back.',
    copySaved: 'Copy saved.', copyAdded: (n) => (n === 1 ? '1 workstream added.' : `${n} workstreams added.`), copyBad: 'That file is not a BoardWeave copy.',
    saveFailed: (e) => `Could not save your changes: ${e}`, readFailed: (e) => `Could not read the file: ${e}`,
    restored: 'Your data file was damaged. The last good backup has been opened, and the damaged file was kept.',
    damaged: 'Your data file was damaged and there was no backup. The damaged file was kept.',
  },
  es: {
    now: (n) => `Ahora (${n})`, backToBoards: 'Volver a los tablones',
    arrange: 'Ordenar', arrangeTip: 'Coloca los tablones de izquierda a derecha según sus enlaces',
    undo: 'Deshacer', undoTip: 'Deshacer (Ctrl+Z). Rehacer con Ctrl+Y', language: 'Idioma', more: 'Más opciones',
    saveCopy: 'Guardar una copia…', addCopy: 'Añadir frentes de una copia…', addExamples: 'Añadir los ejemplos',
    helpTitle: 'Cómo funciona',
    help: [
      ['Doble clic en el fondo', 'Crear un tablón'],
      ['Doble clic en un texto', 'Editarlo'],
      ['Clic derecho en una tarea', 'Añadirle subtareas, una tras otra'],
      ['Arrastrar una tarea o subtarea', 'Cambiarla de orden, o llevarla a otro sitio'],
      ['Arrastrar un frente', 'Cambiarlo de orden'],
      ['Mayús y arrastrar, o Mayús y clic', 'Seleccionar varios tablones, para moverlos juntos'],
      ['Pasar el ratón por una tarea o el título de un tablón', 'Ver sus líneas'],
      ['Arrastrar un punto lila', 'Enlazar un frente, tablón, tarea o subtarea con lo que tiene que esperar'],
      ['Clic en un candado', 'Ver o quitar lo que bloquea'],
      ['Flecha a la izquierda de un tablón', 'Sus ideas'],
      ['Arrastrar el borde de una columna', 'Cambiar su ancho; con doble clic se ajusta al texto'],
      ['Rueda del ratón, o arrastrar el fondo', 'Acercar o alejar, o moverte'],
      ['Ctrl+Z, Ctrl+Y', 'Deshacer, rehacer'],
    ],
    empty: 'Doble clic en cualquier sitio para crear un tablón',
    zoomIn: 'Acercar', zoomOut: 'Alejar', fit: 'Ver todo',

    newStream: 'Nuevo frente', streamActions: 'Acciones del frente', deleteStream: 'Borrar frente',
    renameTip: 'Doble clic para cambiar el nombre', rename: 'Cambiar nombre',
    newBoard: 'Nuevo tablón', boardActions: 'Acciones del tablón', deleteBoard: 'Borrar tablón', fitColumns: 'Ajustar columnas al texto',
    columnTip: 'Arrastra para cambiar el ancho. Doble clic para ajustarlo al texto',
    done: 'Hechas', todo: 'Pendiente', doing: 'En proceso',
    addTask: 'Añadir tarea', addTaskTo: (b) => `Añadir tarea a ${b}`, taskActions: 'Acciones de la tarea', deleteTask: 'Borrar tarea',
    addSub: 'Añadir subtarea', newSub: 'Nueva subtarea', deleteSub: 'Borrar subtarea',
    dotTip: 'Arrastra hasta lo que tiene que esperar a esto',
    markDone: (x) => `Marcar como hecha: ${x}`, markOpen: (x) => `Marcar como no hecha: ${x}`, editText: 'Editar texto',
    comment: 'Comentario', addComment: 'Añadir comentario', editComment: 'Editar comentario',
    save: 'Guardar', cancel: 'Cancelar', remove: 'Quitar', add: 'Añadir', close: 'Cerrar',

    ideas: 'Ideas', showIdeas: 'Ideas para este tablón', hideIdeas: 'Ocultar las ideas', ideasOf: (b, n) => `Ideas de ${b}: ${n}`,
    addIdea: 'Añadir idea', addIdeaTo: (b) => `Añadir idea a ${b}`, ideaActions: 'Acciones de la idea', deleteIdea: 'Borrar idea',
    toTask: 'Convertir en tarea', toIdea: 'Mover a ideas',
    useNotes: 'Usar para notas', useTasks: 'Usar para tareas', notesHint: 'Escribe aquí…', usualNames: 'Usar los nombres de siempre en las columnas',

    blocked: 'Bloqueada', waiting: 'Esperando', nBlocked: (n) => (n === 1 ? '1 bloqueada' : `${n} bloqueadas`), nWaiting: (n) => `${n} esperando`,
    count: (a, b) => `${a} de ${b}`,
    lockTip: 'Ver o quitar lo que bloquea', clockTip: 'Ver o quitar la espera',
    waitsFor: (x) => `Espera a: ${x}`, waitFor: 'Esperar a alguien', waitQuestion: '¿A quién o a qué esperas?',
    stopWaiting: (x) => `Ya no espera a: ${x}`, unlink: (x) => `Dejar de esperar a: ${x}`, removeLinks: 'Quitar enlaces…',
    stillBlocked: (x) => `Sigue bloqueada. Espera a: ${x}`, unblocked: (x) => `Desbloqueado: ${x}`,
    boardBlocked: 'Bloqueado', moveTo: 'Mover a otro frente…', toNewStream: 'Nuevo frente…', boardsMoved: (n, s) => (n === 1 ? `Tablón movido a ${s}.` : `${n} tablones movidos a ${s}.`),
    color: 'Color…', usualColor: 'Color de siempre', gray: 'Gris', violet: 'Violeta', pink: 'Rosa', orange: 'Naranja', yellow: 'Amarillo', green: 'Verde', teal: 'Turquesa', blue: 'Azul',
    onOpening: 'Mostrar al abrir la app', notOnOpening: 'No mostrar al abrir la app', opens: 'Al abrir',
    linksLost: (n) => (n === 1 ? 'Se ha quitado 1 enlace que ya no encaja.' : `Se han quitado ${n} enlaces que ya no encajan.`),
    linkOwn: 'Ya van juntos: uno está dentro del otro.', linkLinked: 'Ya están enlazadas.',
    linkLoop: 'Eso sería un bucle: cada una esperaría a la otra.',

    nowTitle: 'Lo que puedes hacer ahora', nowStuck: 'Todo lo que queda está esperando algo', nowDone: 'Todo hecho', nowEmpty: 'Todavía no hay tareas',
    subsDone: (a, b) => `${a} de ${b} subtareas hechas`, unlocks: (n, x) => `Desbloquea ${n}: ${x}`,
    start: 'Empezar', waitingTitle: 'Esperando a alguien', arrived: 'Ya está',

    streamDeleted: 'Frente borrado. Puedes recuperarlo con Deshacer.', boardDeleted: 'Tablón borrado. Puedes recuperarlo con Deshacer.', taskDeleted: 'Tarea borrada. Puedes recuperarla con Deshacer.', ideaDeleted: 'Idea borrada. Puedes recuperarla con Deshacer.',
    copySaved: 'Copia guardada.', copyAdded: (n) => (n === 1 ? '1 frente añadido.' : `${n} frentes añadidos.`), copyBad: 'Ese archivo no es una copia de BoardWeave.',
    saveFailed: (e) => `No se han podido guardar tus cambios: ${e}`, readFailed: (e) => `No se ha podido leer el archivo: ${e}`,
    restored: 'Tu archivo de datos estaba dañado. Se ha abierto la última copia buena y se ha conservado el dañado.',
    damaged: 'Tu archivo de datos estaba dañado y no había copia. Se ha conservado el dañado.',
  },
};

let lang = 'en';
export const getLang = () => lang;
export const setLang = (l) => { lang = LANGS.includes(l) ? l : 'en'; };
/** Language of the system when there is no choice yet. */
export const systemLang = (code) => (/^es\b/i.test(code ?? '') ? 'es' : 'en');
/** Text in the current language: t('now', 3). */
export const t = (key, ...args) => { const v = TEXTS[lang][key]; return typeof v === 'function' ? v(...args) : v; };
export const keysOf = (l) => Object.keys(TEXTS[l]);
export const kindOf = (l, key) => typeof TEXTS[l][key];
