import 'dotenv/config';
import { app } from './app.js';
import { firebaseApp } from './firebase.js';

firebaseApp();
const port = Number(process.env.PORT || 8080);
app.listen(port, () => console.log(`FarmGate API listening on ${port}`));
