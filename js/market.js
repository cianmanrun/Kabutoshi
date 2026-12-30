import {nav} from './ui.js';
import {list} from './board.js';

nav();
list();
setInterval(list,15000);
addEventListener('online',list);
