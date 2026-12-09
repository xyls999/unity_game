// Test-only access to live renderer objects in the Vite browser session.
export async function bindStage(cmd) {
  const { result } = await cmd('Runtime.evaluate', {
    expression: `(async()=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/engine3d/Dungeon3DScene.ts')); return (await import(url.name)).Dungeon3DScene.prototype;})()`,
    awaitPromise: true,
  });
  const instances = await cmd('Runtime.queryObjects', { prototypeObjectId: result.objectId });
  await cmd('Runtime.callFunctionOn', {
    objectId: instances.objects.objectId,
    functionDeclaration: 'function(){ window.__testStage = this[0]; }',
  });
}

export const liveRigIds = `Array.from(window.__testStage?.entities?.values() ?? []).filter(e => e.rig?.root.parent === e.group && e.bodyMesh.visible === false).map(e => e.typeId)`;
