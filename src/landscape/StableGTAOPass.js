import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";

const exclude = material => material.transparent || !material.depthWrite;

// The normal override would turn engine glows into solid occluders. Only
// remember objects we actually hide, leaving inactive subtrees untouched.
export class StableGTAOPass extends GTAOPass {
  hiddenObjects = [];

  hideEffect = object => {
    if (object.isPoints || object.isLine || (object.isMesh &&
      (Array.isArray(object.material) ? object.material.every(exclude) : exclude(object.material)))) {
      this.hiddenObjects.push(object);
      object.visible = false;
    }
  };

  overrideVisibility() {
    this.scene.traverseVisible(this.hideEffect);
  }

  restoreVisibility() {
    for (const object of this.hiddenObjects) object.visible = true;
    this.hiddenObjects.length = 0;
  }

  // The main render has already updated the scene for this frame.
  renderOverride(...args) {
    const auto = this.scene.matrixWorldAutoUpdate;
    this.scene.matrixWorldAutoUpdate = false;
    try {
      super.renderOverride(...args);
    } finally {
      this.scene.matrixWorldAutoUpdate = auto;
    }
  }
}
