import type { LyfeModule } from '../core/modules';
import { academic } from './academic';
import { finance } from './finance';
import { health } from './health';
import { nutrition } from './nutrition';
import { overview } from './overview';
import { training } from './training';

/** Every module in the app, in navigation order. */
export const modules: LyfeModule[] = [overview, health, nutrition, training, academic, finance];
