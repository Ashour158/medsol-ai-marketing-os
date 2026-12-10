import type {RulePack} from '../rule-packs.js';
import {EGYPT_EDA_PACK} from './egypt-eda.js';
import {SAUDI_SFDA_PACK} from './saudi-sfda.js';
import {UAE_LICENCE_PACK} from './uae-licence.js';

/**
 * The three regional packs ship as data files. They are deliberately exported unsigned: the release environment signs
 * them with the key it holds, and `validateRulePack` rejects an unsigned pack, so an unsigned file cannot be activated by
 * accident. Nothing here is a secret, a key or a credential.
 */
export const REGIONAL_PACKS:readonly Omit<RulePack,'signature'>[]=[EGYPT_EDA_PACK,SAUDI_SFDA_PACK,UAE_LICENCE_PACK];
export {EGYPT_EDA_PACK,SAUDI_SFDA_PACK,UAE_LICENCE_PACK};
