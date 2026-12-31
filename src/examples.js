// Two invented workstreams, to see how everything works. Pure.
import { VERSION, newBoard, newStream, newTask, newSub } from './model.js';

// Task: 'text' or ['text', { doing, done, wait, note, subs: ['*done one', 'open one'] }]. [en, es] pairs are texts.
const GAME = {
  name: ['Small game', 'Juego pequeño'],
  boards: [
    { title: ['Level 1', 'Nivel 1'], x: 0, y: 0, tasks: [
      { text: ['Sketch the map', 'Dibujar el mapa'], done: true },
      { id: 'enemies', text: ['Place the enemies', 'Colocar los enemigos'], doing: true, subs: [
        { text: ['Harbor', 'Puerto'], done: true }, { id: 'lighthouse', text: ['Lighthouse', 'Faro'] }, { id: 'cave', text: ['Cave', 'Cueva'] }] },
      { id: 'test', text: ['Test the level', 'Probar el nivel'] }],
    ideas: [['A secret room behind the waterfall', 'Una sala secreta tras la cascada'], ['Fog in the harbor', 'Niebla en el puerto']] },
    { title: ['Art', 'Arte'], x: 0, y: 330, tasks: [
      { id: 'logo', text: ['Final logo', 'Logo final'], wait: ['the logo artist', 'la persona del logo'] },
      { id: 'shots', text: ['Take screenshots', 'Hacer capturas'] },
      { id: 'capsule', text: ['Store cover', 'Portada de la tienda'] }] },
    { title: ['Store page', 'Página de la tienda'], x: 660, y: 60, tasks: [
      { id: 'about', text: ['Write the description', 'Escribir la descripción'], note: ['Say what makes it different in the first line.', 'Decir en la primera línea qué la hace diferente.'] },
      { id: 'trailer', text: ['Record the trailer', 'Grabar el tráiler'] },
      { id: 'publish', text: ['Publish the page', 'Publicar la página'] }] },
    { title: ['Demo', 'Demo'], x: 1260, y: 110, tasks: [
      { id: 'menu', text: ['Main menu', 'Menú principal'], doing: true },
      { id: 'wishlist', text: ['Link to the store', 'Enlace a la tienda'] },
      { id: 'send', text: ['Send it to players', 'Enviarla a jugadores'] }] },
    { title: ['Remember', 'Para recordar'], x: 660, y: 420, text: [
      'The demo lasts 20 minutes at most.\n\nColors: cold at sea, warm in the caves.',
      'La demo dura 20 minutos como mucho.\n\nColores: fríos en el mar, cálidos en las cuevas.'] },
  ],
  links: [['enemies', 'test'], ['lighthouse', 'shots'], ['cave', 'trailer'], ['logo', 'capsule'], ['shots', 'publish'], ['capsule', 'publish'],
    ['about', 'publish'], ['trailer', 'publish'], ['publish', 'wishlist'], ['menu', 'send'], ['wishlist', 'send'], ['test', 'send']],
};

const HOME = {
  name: ['Home', 'Casa'],
  boards: [
    { title: ['Bathroom', 'Baño'], x: 0, y: 0, tasks: [
      { id: 'pipe', text: ['Replace the pipe', 'Cambiar la tubería'], wait: ['the plumber', 'el fontanero'] },
      { id: 'tiles', text: ['Tile the wall', 'Alicatar la pared'] },
      { id: 'buy', text: ['Buy grout', 'Comprar lechada'], note: ['Light gray, 5 kg.', 'Gris claro, 5 kg.'] },
      { id: 'grout', text: ['Grout the tiles', 'Rejuntar'] }] },
    { title: ['Garden shelter', 'Cobertizo'], x: 0, y: 400, tasks: [
      { id: 'wood', text: ['Buy wood', 'Comprar madera'] },
      { id: 'build', text: ['Build the frame', 'Montar la estructura'], subs: [
        { text: ['Cut', 'Cortar'] }, { text: ['Sand', 'Lijar'] }, { text: ['Join', 'Unir'] }] }] },
    { title: ['Living room', 'Salón'], x: 660, y: 100, note: ['The furniture goes to the shelter while it dries.', 'Los muebles van al cobertizo mientras se seca.'], tasks: [
      { text: ['Choose the color', 'Elegir el color'], done: true },
      { id: 'clear', text: ['Clear the room', 'Vaciar el salón'] },
      { id: 'paint', text: ['Paint', 'Pintar'] }] },
  ],
  links: [['pipe', 'tiles'], ['tiles', 'grout'], ['buy', 'grout'], ['wood', 'build'], ['build', 'clear'], ['clear', 'paint']],
};

function build(plan, k) {
  const ids = {}, text = (pair) => (pair ? pair[k] : '');
  const boards = plan.boards.map((b) => newBoard(text(b.title), b.x, b.y, {
    note: text(b.note), kind: b.text ? 'notes' : 'tasks', text: text(b.text), ideas: (b.ideas ?? []).map((x) => newTask(text(x))),
    tasks: (b.tasks ?? []).map((p) => {
      const task = newTask(text(p.text), { doing: !!p.doing, done: !!p.done, wait: text(p.wait), note: text(p.note) });
      if (p.id) ids[p.id] = task.id;
      task.subs = (p.subs ?? []).map((q) => {
        const sub = { ...newSub(text(q.text)), done: !!q.done };
        if (q.id) ids[q.id] = sub.id;
        return sub;
      });
      return task;
    }),
  }));
  return { stream: newStream(text(plan.name), { boards }), links: plan.links.map(([a, b]) => [ids[a], ids[b]]) };
}

/** Data with the two workstreams, ready to use. */
export const exampleData = (lang) => {
  const built = [GAME, HOME].map((p) => build(p, lang === 'es' ? 1 : 0));
  return { version: VERSION, cur: 0, streams: built.map((b) => b.stream), links: built.flatMap((b) => b.links) };
};
