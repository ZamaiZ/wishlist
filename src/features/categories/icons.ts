import type { IconType } from 'react-icons'
import { GenIcon } from 'react-icons/lib'
import {
  FaBed, FaBicycle, FaBlender, FaBook, FaBroom, FaCamera, FaCar, FaCouch, FaDumbbell, FaGamepad, FaGift, FaGlasses, FaHeadphones,
  FaHouse, FaKitchenSet, FaLaptop, FaMobileScreen, FaMusic, FaPaw, FaPlane, FaPumpSoap, FaSeedling, FaShirt, FaTag, FaTv,
} from 'react-icons/fa6'
import { GiDelicatePerfume, GiLipstick, GiPearlNecklace, GiToothbrush } from 'react-icons/gi'
import { PiPantsFill, PiSneakerFill, PiWashingMachineFill } from 'react-icons/pi' // o que o Font Awesome 6 não tem (calça, tênis, colar, batom…)

// nenhuma coleção tem cotonete: haste na diagonal com algodão nas duas pontas
const CottonSwab = GenIcon({
  tag: 'svg',
  attr: { viewBox: '0 0 24 24' },
  child: [{ tag: 'path', attr: { d: 'M5.5 18.500L18.500 5.500', fill: 'none', stroke: 'currentColor', strokeWidth: '1.6', strokeLinecap: 'round' }, child: [] },
    { tag: 'path', attr: { d: 'M3.800 20.200l3.400-3.400M16.800 7.200l3.400-3.400', fill: 'none', stroke: 'currentColor', strokeWidth: '5', strokeLinecap: 'round' }, child: [] }],
})

export const CATEGORY_ICONS: Record<string, IconType> = {
  tag: FaTag, house: FaHouse, kitchen: FaKitchenSet, blender: FaBlender, appliance: PiWashingMachineFill, couch: FaCouch, bed: FaBed,
  laptop: FaLaptop, phone: FaMobileScreen, tv: FaTv, headphones: FaHeadphones, camera: FaCamera, game: FaGamepad,
  shirt: FaShirt, pants: PiPantsFill, shoe: PiSneakerFill, glasses: FaGlasses, jewelry: GiPearlNecklace,
  cosmetics: GiLipstick, perfume: GiDelicatePerfume, soap: FaPumpSoap, toothbrush: GiToothbrush, swab: CottonSwab,
  broom: FaBroom,
  book: FaBook, music: FaMusic, gym: FaDumbbell,
  bike: FaBicycle, car: FaCar, plane: FaPlane, paw: FaPaw, plant: FaSeedling, gift: FaGift,
}

export const iconOf = (key: string | undefined): IconType => CATEGORY_ICONS[key ?? ''] ?? FaTag
