import { initializeApp } from 'firebase/app';
import { doc, getFirestore, GeoPoint, Timestamp } from 'firebase/firestore';

const firestore = getFirestore(initializeApp({ projectId: 'inference' }, 'inference-data'));

const chef = (id: string) => doc(firestore, 'chefs', id);
const day = (index: number) => Timestamp.fromMillis(index * 86_400_000);

// dish, servings, vegan, difficulty, chef, tags, calories
const rows = [
    ['Goulash', 4, false, 'medium', 'rosa', ['stew', 'winter'], 520],
    ['Pesto', 2, false, 'easy', 'rosa', ['quick', 'summer'], 380],
    ['Dal', 4, true, 'easy', 'ravi', ['stew', 'quick'], 310],
    ['Risotto', 3, false, 'medium', 'luca', ['winter'], 450],
    ['Gazpacho', 6, true, 'easy', 'ines', ['summer', 'quick'], 150],
    ['Ramen', 2, false, 'hard', 'ravi', ['stew', 'winter'], 610],
    ['Tabbouleh', 4, true, 'easy', 'ines', ['summer'], 220],
    ['Strudel', 8, false, 'hard', 'rosa', ['winter'], 390],
    ['Minestrone', 6, true, 'medium', 'luca', ['stew'], 240],
    ['Focaccia', 8, true, 'medium', 'luca', ['quick'], 270],
] as const;

export const recipeDocuments = rows.map(([dish, servings, vegan, difficulty, cook, tags, calories], index) => ({
    dish,
    servings,
    vegan,
    difficulty,
    chef: chef(cook),
    tags: [...tags],
    cookedAt: day(index),
    origin: new GeoPoint(index, index),
    photo: `recipes/${dish.toLowerCase()}.jpg`,
    contact: `${cook}@kitchen.example`,
    ingredients: [{ item: `Main of ${dish}`, grams: 100 + index }],
    nutrition: { calories },
    // filled in most documents, one outlier
    ...(index < 9 && { source: index === 0 ? 'family recipe' : `https://kitchen.example/${index}` }),
    // filled in few documents
    ...(index < 2 && { remark: `Remark on ${dish}` }),
}));

/** Only what the documents clearly determine. */
export const recipeProperties = {
    dish: { dataType: 'string', name: 'Dish', validation: { required: true } },
    servings: { dataType: 'number', validation: { required: true } },
    vegan: { dataType: 'boolean' },
    difficulty: {
        dataType: 'string',
        enumValues: [{ id: 'easy', label: 'Easy' }, { id: 'hard', label: 'Hard' }, { id: 'medium', label: 'Medium' }],
    },
    chef: { dataType: 'reference', path: 'chefs' },
    tags: {
        dataType: 'array',
        of: {
            dataType: 'string',
            enumValues: [
                { id: 'quick', label: 'Quick' }, { id: 'stew', label: 'Stew' },
                { id: 'summer', label: 'Summer' }, { id: 'winter', label: 'Winter' },
            ],
        },
    },
    cookedAt: { dataType: 'date' },
    origin: { dataType: 'geopoint' },
    photo: { dataType: 'file', preview: 'image', storage: { acceptedFiles: ['image/*'], storagePath: 'recipes' } },
    contact: { dataType: 'string' },
    ingredients: { dataType: 'array', of: { dataType: 'map' } },
    nutrition: { dataType: 'map', properties: { calories: { dataType: 'number' } } },
    source: { dataType: 'url', url: true },
    remark: { dataType: 'string' },
};
