// soundfeel/more/materials: only the catalogue's materials (see src/more/index.ts).
import { k } from '../kit';
import { materialNotes, moreMaterials } from '../materials';

for (const [name, physics] of Object.entries(moreMaterials)) if (!k.allMaterials().includes(name)) k.addMaterial(name, physics);
export { materialNotes };
export const catalogueMaterials = Object.keys(moreMaterials);
