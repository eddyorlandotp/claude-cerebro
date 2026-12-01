// Obrero de la biblioteca (worker_threads): lee y parte archivos en pasajes; el hilo principal los guarda.
// Recibe { lote, tareas: [{ ruta, clase }] } y responde { lote, resultados: [trozos | null] }.
import { parentPort } from 'node:worker_threads';
import { trocearArchivo } from './biblioteca-trozos.mjs';

parentPort.on('message', ({ lote, tareas }) => {
  const resultados = tareas.map((t) => trocearArchivo(t));
  parentPort.postMessage({ lote, resultados });
});
