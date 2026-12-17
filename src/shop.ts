import type { SaveData } from './persistence';

export type TubeSkin = {
  id: string;
  name: string;
  price: number;
  description: string;
  outlineColor: string;
  highlightColor: string;
  glassColor: string;
};

export const TUBE_SKINS: TubeSkin[] = [
  {
    id: 'crystal',
    name: 'Tubos de cristal',
    price: 0,
    description: 'El estilo clásico y transparente.',
    outlineColor: '#DDE6FF',
    highlightColor: '#FFFFFF',
    glassColor: '#FFFFFF0C',
  },
  {
    id: 'lab',
    name: 'Tubos de laboratorio',
    price: 80,
    description: 'Cristal azulado de laboratorio.',
    outlineColor: '#60A5FA',
    highlightColor: '#BFDBFE',
    glassColor: '#3B82F624',
  },
  {
    id: 'bottle',
    name: 'Botellas',
    price: 120,
    description: 'Un acabado cálido de botella.',
    outlineColor: '#FBBF24',
    highlightColor: '#FEF3C7',
    glassColor: '#F59E0B1C',
  },
  {
    id: 'neon',
    name: 'Tubos neón',
    price: 180,
    description: 'Brilla con tonos eléctricos.',
    outlineColor: '#D946EF',
    highlightColor: '#F0ABFC',
    glassColor: '#D946EF18',
  },
];

export type ShopResult = 'purchased' | 'equipped' | 'already-equipped' | 'insufficient' | 'unknown-item';

export function purchaseOrEquipTube(save: SaveData, id: string): {
  save: SaveData;
  result: ShopResult;
} {
  const item = TUBE_SKINS.find((skin) => skin.id === id);
  if (!item) return { save, result: 'unknown-item' };

  if (save.purchased.includes(item.id)) {
    if (save.equipped.tube === item.id) return { save, result: 'already-equipped' };
    return {
      save: { ...save, equipped: { ...save.equipped, tube: item.id } },
      result: 'equipped',
    };
  }

  if (save.coins < item.price) return { save, result: 'insufficient' };

  return {
    save: {
      ...save,
      coins: save.coins - item.price,
      purchased: [...save.purchased, item.id],
      equipped: { ...save.equipped, tube: item.id },
    },
    result: 'purchased',
  };
}
