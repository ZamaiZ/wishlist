import type { IconType } from 'react-icons'
import {
  FaBed, FaBicycle, FaBlender, FaBook, FaCamera, FaCar, FaCouch, FaDumbbell, FaGamepad, FaGift, FaGlasses, FaHeadphones,
  FaHouse, FaKitchenSet, FaLaptop, FaMobileScreen, FaMusic, FaPaw, FaPlane, FaSeedling, FaShirt, FaTag, FaTv,
} from 'react-icons/fa6'
import { GiPearlNecklace } from 'react-icons/gi'
import { PiPantsFill, PiSneakerFill } from 'react-icons/pi' // o que o Font Awesome 6 não tem (calça, tênis, colar)

export const CATEGORY_ICONS: Record<string, IconType> = {
  tag: FaTag, house: FaHouse, kitchen: FaKitchenSet, blender: FaBlender, couch: FaCouch, bed: FaBed,
  laptop: FaLaptop, phone: FaMobileScreen, tv: FaTv, headphones: FaHeadphones, camera: FaCamera, game: FaGamepad,
  shirt: FaShirt, pants: PiPantsFill, shoe: PiSneakerFill, glasses: FaGlasses, jewelry: GiPearlNecklace, book: FaBook, music: FaMusic, gym: FaDumbbell,
  bike: FaBicycle, car: FaCar, plane: FaPlane, paw: FaPaw, plant: FaSeedling, gift: FaGift,
}

export const iconOf = (key: string | undefined): IconType => CATEGORY_ICONS[key ?? ''] ?? FaTag
