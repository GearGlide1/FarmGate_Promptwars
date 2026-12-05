import type { CropCode, Language } from '../domain/types';
import onionImg from './produce/onion.jpg';
import potatoImg from './produce/potato.jpg';
import tomatoImg from './produce/tomato.jpg';
import cauliflowerImg from './produce/cauliflower.jpg';
import farmerHeroImg from './produce/farmer-hero.jpg';
import hubExteriorImg from './produce/hub-exterior.jpg';
import farmGateLogo from './farmgate-logo-wordmark.png';

export const BRAND_ASSETS = {
  logo: farmGateLogo,
  farmerHero: farmerHeroImg,
  hubExterior: hubExteriorImg,
};

export interface CropCatalogItem {
  code: CropCode;
  nameEn: string;
  nameHi: string;
  image: string;
}

export const CROP_CATALOG: CropCatalogItem[] = [
  { code: 'onion', nameEn: 'Onion', nameHi: 'प्याज', image: onionImg },
  { code: 'potato', nameEn: 'Potato', nameHi: 'आलू', image: potatoImg },
  { code: 'tomato', nameEn: 'Tomato', nameHi: 'टमाटर', image: tomatoImg },
  { code: 'cauliflower', nameEn: 'Cauliflower', nameHi: 'गोभी', image: cauliflowerImg },
];

export function getCropImage(code: CropCode): string {
  const found = CROP_CATALOG.find((c) => c.code === code);
  return found ? found.image : onionImg;
}

export function getCropLabel(code: CropCode, customName: string, customNameHi: string | undefined, lang: Language): string {
  if (code !== 'other') {
    const found = CROP_CATALOG.find((c) => c.code === code);
    if (found) return lang === 'hi' ? found.nameHi : found.nameEn;
  }
  return lang === 'hi' ? (customNameHi || customName) : customName;
}
