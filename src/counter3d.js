import {makeGallery} from './gallery3d';
import {makeAtlas} from './outingAtlas';

export function makeCounter(canvas, items, outing, notify, activate) {
  return (outing ? makeAtlas : makeGallery)(canvas, items, notify, activate);
}
