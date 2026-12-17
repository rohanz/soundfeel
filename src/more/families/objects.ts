// soundfeel/more/objects: only this family of the catalogue (see src/more/index.ts). Safe to import beside
// soundfeel/more or other families: a name already registered is skipped.
import { registerAll } from '../kit';
import { objects } from '../objects';

registerAll(objects);
export { objects };
