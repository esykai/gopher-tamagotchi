import { CupSoda, Donut, Droplets, Gift, Salad, Sandwich, type LucideIcon } from 'lucide-react';
import type { ShopIcon } from '../game/game';

export const SHOP_ICONS: Record<ShopIcon, LucideIcon> = {
  sandwich: Sandwich,
  cup: CupSoda,
  donut: Donut,
  droplets: Droplets,
  salad: Salad,
  gift: Gift,
};
