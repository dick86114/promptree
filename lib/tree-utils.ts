import { Version, Image } from '@prisma/client';

export type VersionWithRelations = Version & {
  images: Image[];
  _count?: {
    images: number;
  };
};

export type VersionNode = VersionWithRelations & {
  children: VersionNode[];
};

export function buildTree(versions: VersionWithRelations[]): VersionNode[] {
  const versionMap = new Map<string, VersionNode>();
  const roots: VersionNode[] = [];

  // First pass: create nodes and map them
  versions.forEach((version) => {
    versionMap.set(version.id, { ...version, children: [] });
  });

  // Second pass: connect children to parents
  versions.forEach((version) => {
    const node = versionMap.get(version.id);
    if (!node) return;

    if (version.parentId && versionMap.has(version.parentId)) {
      const parent = versionMap.get(version.parentId);
      parent?.children.push(node);
    } else {
      roots.push(node);
    }
  });

  // Sort children by createdAt (optional, but good for consistency)
  const sortNodes = (nodes: VersionNode[]) => {
    nodes.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    nodes.forEach(node => sortNodes(node.children));
  };

  sortNodes(roots);

  return roots;
}
