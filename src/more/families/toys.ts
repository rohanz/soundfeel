// soundfeel/more/toys: only this family of the catalogue (see src/more/index.ts). Safe to import beside
// soundfeel/more or other families: a name already registered is skipped.
import { registerAll } from '../kit';
import { toys } from '../toys';

registerAll(toys);
export { toys };
