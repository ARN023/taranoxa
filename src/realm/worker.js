import {parentPort, workerData} from 'node:worker_threads';
const {need, body} = workerData;
const bytes = need.kind === 'body' ? (await import('./sew.js')).sew(need.who) : (await import('./rehearse.js')).drape(need, body);
parentPort.postMessage(new Uint8Array(bytes));
