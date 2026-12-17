// soundfeel/more/navigation: only this family of the catalogue (see src/more/index.ts). Safe to import beside
// soundfeel/more or other families: a name already registered is skipped.
import { registerAll } from '../kit';
import { navigation } from '../navigation';

registerAll(navigation);
export { navigation };
