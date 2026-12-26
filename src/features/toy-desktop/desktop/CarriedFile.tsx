import { Emoji } from '../../../components/ui/Emoji.tsx';
import { getNode } from '../model/fileSystem.ts';
import { useDesktopContext } from './desktopContext.ts';
import { displayNodeName, nodePicture } from './labels.ts';

/**
 * The file or folder being carried, drawn over every window so it never slides under an edge. It
 * takes no clicks, so the pointer reaches the place under it.
 */
export function CarriedFile() {
  const { desktop, files } = useDesktopContext();
  if (files.carried === null) return null;
  const { nodeId, item, from } = files.carried;
  const node = getNode(desktop.state.fs, nodeId);
  if (node === undefined) return null;
  return (
    <div
      className='td-carried-file'
      aria-hidden='true'
      style={{ left: from.left, top: from.top, width: from.width, translate: files.carry.item(item).style.translate }}
    >
      <Emoji id={nodePicture(node)} decorative className='td-item-picture' />
      <span className='td-item-name'>{displayNodeName(node, desktop.state.fs)}</span>
    </div>
  );
}
