import * as THREE from 'three';
import {
  createAgent47BackHeadTexture,
  createAgent47FaceTexture,
  createNpcFaceTexture,
} from './textures';

import type { LimbId, RagdollLimbAngles, SeveredLimbMap } from './combatPhysics';

import { CharacterCustomization, WealthTier } from '../types/game';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm?: THREE.Group;
  rightForearm?: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin?: THREE.Group;
  rightShin?: THREE.Group;
  contactShadow?: THREE.Mesh;
  stumps?: Record<LimbId, THREE.Group>;
  style?: NpcStyle;
  briefcase?: THREE.Group;
  phone?: THREE.Group;
  weapons?: Record<string, THREE.Group>;
  pistolSuppressor?: THREE.Object3D;
  pistolSlide?: THREE.Group;
  revolverHammer?: THREE.Mesh;
  walkPhase: number;
  skinMat?: THREE.MeshStandardMaterial;
  shirtMat?: THREE.MeshStandardMaterial;
  suitMat?: THREE.MeshStandardMaterial;
  pantsMat?: THREE.MeshStandardMaterial;
  tieGroup?: THREE.Group;
  sunglassesMesh?: THREE.Mesh;
  maskMesh?: THREE.Mesh;
  hatMesh?: THREE.Mesh;
  badgeMesh?: THREE.Mesh;
  bloodWounds?: THREE.Group;
}

export function applyNpcStyleToRig(rig: CharacterRig, style?: NpcStyle) {
  if (!style) return;
  if (rig.skinMat) rig.skinMat.color.set(style.skinHex);
  if (rig.shirtMat) rig.shirtMat.color.set(style.shirtHex);
  if (rig.pantsMat) rig.pantsMat.color.set(style.pantsHex);
}

export function applyCharacterCustomization(
  rig: CharacterRig,
  custom: CharacterCustomization,
) {
  if (rig.suitMat) rig.suitMat.color.set(custom.jacketColor);
  if (rig.pantsMat) rig.pantsMat.color.set(custom.pantsColor);
  if (rig.sunglassesMesh) rig.sunglassesMesh.visible = custom.hasSunglasses;
  if (rig.maskMesh) rig.maskMesh.visible = custom.hasSurgicalMask;
  if (rig.hatMesh) rig.hatMesh.visible = custom.hairStyle === 'hat';
  if (rig.badgeMesh) rig.badgeMesh.visible = custom.disguise === 'disguise-police';
  if (rig.tieGroup) {
    rig.tieGroup.visible =
      custom.disguise === 'disguise-suit' || custom.disguise === 'disguise-doctor';
  }
}

export function buildPistolModel(): {
  pistol: THREE.Group;
  suppressor: THREE.Group;
  slideGroup: THREE.Group;
} {
  const pistol = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    roughness: 0.56,
    metalness: 0.35,
  });
  const slideMat = new THREE.MeshStandardMaterial({
    color: 0x2c323d,
    roughness: 0.28,
    metalness: 0.82,
  });
  const gripPanelMat = new THREE.MeshStandardMaterial({
    color: 0x111216,
    roughness: 0.88,
    metalness: 0.08,
  });
  const steelAccentMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.2,
    metalness: 0.92,
  });
  const sightGlowMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });
  const suppressorMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    roughness: 0.42,
    metalness: 0.68,
  });

  // 1. Angled ergonomic grip + rubberized grip panels + flared magwell basepad
  const gripGroup = new THREE.Group();
  gripGroup.position.set(0, 0.035, 0.025);
  gripGroup.rotation.x = 0.22; // Realistic grip rake angle

  const gripCore = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.082, 0.145), frameMat);
  gripCore.castShadow = true;
  const gripPanelL = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.066, 0.112), gripPanelMat);
  const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.088, 0.018), steelAccentMat);
  magBase.position.set(0, -0.002, 0.078);
  gripGroup.add(gripCore, gripPanelL, magBase);
  pistol.add(gripGroup);

  // 2. Lower receiver + tactical Picatinny dust-cover rail + trigger guard
  const lowerReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.23, 0.03), frameMat);
  lowerReceiver.position.set(0, 0.12, -0.03);
  lowerReceiver.castShadow = true;

  const tacRail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.085, 0.014), frameMat);
  tacRail.position.set(0, 0.19, -0.01);

  // Trigger guard frame & brushed steel trigger
  const guardBottom = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.075, 0.012), frameMat);
  guardBottom.position.set(0, 0.105, 0.022);
  const guardFront = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.012, 0.045), frameMat);
  guardFront.position.set(0, 0.14, 0.002);
  const triggerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.032), steelAccentMat);
  triggerBlade.position.set(0, 0.098, 0.002);
  triggerBlade.rotation.x = -0.35;

  pistol.add(lowerReceiver, tacRail, guardBottom, guardFront, triggerBlade);

  // 3. Machined beveled upper slide + rear serrations + steel ejection chamber
  const slideMain = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.255, 0.044), slideMat);
  slideMain.position.set(0, 0.128, -0.064);
  slideMain.castShadow = true;

  const slideBevelTop = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.25, 0.012), slideMat);
  slideBevelTop.position.set(0, 0.128, -0.089);

  // Exposed silver barrel breech in ejection port
  const breechBlock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.055, 0.018), steelAccentMat);
  breechBlock.position.set(0.008, 0.14, -0.076);

  // Rear cocking serrations
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.007, 0.032), frameMat);
    rib.position.set(0, 0.022 + i * 0.016, -0.064);
    pistol.add(rib);
  }

  // Rear hammer spur & beaver-tail
  const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, 0.018), steelAccentMat);
  hammer.position.set(0, -0.004, -0.056);

  // Threaded steel barrel tip protruding from slide muzzle
  const barrelTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.036, 12),
    steelAccentMat,
  );
  barrelTip.position.set(0, 0.266, -0.064);

  // 4. Front blade & rear notch iron sights with green tritium dots
  const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.018, 0.014), frameMat);
  rearSight.position.set(0, 0.02, -0.098);
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.014), frameMat);
  frontSight.position.set(0, 0.242, -0.098);
  const frontDot = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.006, 0.007), sightGlowMat);
  frontDot.position.set(0, 0.236, -0.101);
  const rearDotL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.005, 0.006), sightGlowMat);
  rearDotL.position.set(-0.011, 0.014, -0.101);
  const rearDotR = rearDotL.clone();
  rearDotR.position.x = 0.011;

  // Group reciprocating upper slide elements for blowback recoil animation
  const slideGroup = new THREE.Group();
  slideGroup.add(
    slideMain,
    slideBevelTop,
    breechBlock,
    hammer,
    rearSight,
    frontSight,
    frontDot,
    rearDotL,
    rearDotR,
  );
  pistol.add(slideGroup);

  // Muzzle tip anchor for exact flash & tracer origin
  const muzzleTip = new THREE.Object3D();
  muzzleTip.position.set(0, 0.285, -0.064);
  pistol.add(muzzleTip);
  pistol.userData.muzzleTip = muzzleTip;

  // Ejection port anchor for brass casing ejection
  const ejectionPort = new THREE.Object3D();
  ejectionPort.position.set(0.04, 0.145, -0.076);
  pistol.add(ejectionPort);
  pistol.userData.ejectionPort = ejectionPort;

  // 5. Detachable Modular Tactical Suppressor (knurled collar + fluted tube + front cap)
  const suppressor = new THREE.Group();
  suppressor.position.set(0, 0.275, -0.064);
  const suppMuzzleTip = new THREE.Object3D();
  suppMuzzleTip.position.set(0, 0.255, 0);
  suppressor.add(suppMuzzleTip);
  suppressor.userData.muzzleTip = suppMuzzleTip;

  const lockCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.026, 12),
    steelAccentMat,
  );
  lockCollar.position.y = 0.013;

  const canBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.027, 0.19, 14),
    suppressorMat,
  );
  canBody.position.y = 0.12;
  canBody.castShadow = true;

  const ribRing1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.016, 14),
    frameMat,
  );
  ribRing1.position.y = 0.065;
  const ribRing2 = ribRing1.clone();
  ribRing2.position.y = 0.165;

  const endCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.028, 0.016, 14),
    steelAccentMat,
  );
  endCap.position.y = 0.222;

  suppressor.add(lockCollar, canBody, ribRing1, ribRing2, endCap);
  suppressor.visible = false;
  pistol.add(suppressor);

  return { pistol, suppressor, slideGroup };
}

export interface NpcStyle {
  skinHex: string;
  shirtHex: string;
  pantsHex: string;
  hairHex?: string;
  eyeHex?: string;
  hatHex?: string;
  hasStache?: boolean;
  hasGlasses?: boolean;
  hasTie?: boolean;
  tieHex?: string;
  isPolice?: boolean;
  wealthClass?: WealthTier;
}

/**
 * Builds Agent 47 in Schedule-I chunky stylized proportions:
 * - Slightly oversized smooth-blocky bald head (NO barcode on back) with piercing ice-blue eyes & stern brow.
 * - Charcoal tailored suit jacket, crisp white collar, crimson tie, black leather gloves, dress shoes.
 * - Optional briefcase upgrade unlocked in the Schwarzmarkt.
 */
export function buildAgent47(anisotropy: number): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x2e323b,
    roughness: 0.68,
    metalness: 0.1,
    envMapIntensity: 0.85,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x343944,
    roughness: 0.72,
    metalness: 0.08,
    envMapIntensity: 0.8,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.52,
    metalness: 0.02,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.42,
    metalness: 0.1,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe7b994,
    roughness: 0.62,
    metalness: 0.02,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x101014,
    roughness: 0.34,
    metalness: 0.14,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.22,
    metalness: 0.26,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    roughness: 0.2,
    metalness: 0.9,
  });

  const faceTex = createAgent47FaceTexture(anisotropy);
  const backTex = createAgent47BackHeadTexture(anisotropy);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.62,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const backMat = new THREE.MeshStandardMaterial({
    map: backTex,
    roughness: 0.62,
    metalness: 0.02,
  });

  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const createLeg = (sideX: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(sideX, 0.72, 0);

    const upperLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.095, 0.34, 10),
      pantsMat,
    );
    upperLeg.position.y = -0.17;
    upperLeg.castShadow = true;
    upperLeg.receiveShadow = true;
    legGroup.add(upperLeg);

    const shinGroup = new THREE.Group();
    shinGroup.position.set(0, -0.34, 0);
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.094, 8, 6), pantsMat);
    const lowerLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.072, 0.29, 10),
      pantsMat,
    );
    lowerLeg.position.y = -0.145;
    lowerLeg.castShadow = true;
    lowerLeg.receiveShadow = true;

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.11, 0.31),
      shoeMat,
    );
    shoe.position.set(0, -0.32, 0.045);
    shoe.castShadow = true;
    shinGroup.add(kneeCap, lowerLeg, shoe);
    legGroup.add(shinGroup);

    return { legGroup, shinGroup };
  };

  const leftLegBuilt = createLeg(-0.14);
  const rightLegBuilt = createLeg(0.14);
  const leftLeg = leftLegBuilt.legGroup;
  const rightLeg = rightLegBuilt.legGroup;
  bodyPivot.add(leftLeg, rightLeg);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.05, 0);
  bodyPivot.add(torsoGroup);

  const jacket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.27, 0.66, 12),
    suitMat,
  );
  jacket.scale.set(1.06, 1, 0.62);
  jacket.castShadow = true;
  jacket.receiveShadow = true;
  torsoGroup.add(jacket);

  const jacketHem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.275, 0.285, 0.14, 12),
    suitMat,
  );
  jacketHem.scale.set(1.06, 1, 0.62);
  jacketHem.position.y = -0.29;
  jacketHem.castShadow = true;
  torsoGroup.add(jacketHem);

  const shirtFront = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.42, 0.03),
    shirtMat,
  );
  shirtFront.position.set(0, 0.11, 0.165);
  torsoGroup.add(shirtFront);

  const lapelGeo = new THREE.BoxGeometry(0.078, 0.37, 0.032);
  const leftLapel = new THREE.Mesh(lapelGeo, suitMat);
  leftLapel.position.set(-0.11, 0.11, 0.17);
  leftLapel.rotation.z = -0.18;
  const rightLapel = new THREE.Mesh(lapelGeo, suitMat);
  rightLapel.position.set(0.11, 0.11, 0.17);
  rightLapel.rotation.z = 0.18;
  torsoGroup.add(leftLapel, rightLapel);

  const tieGroup = new THREE.Group();
  const tieKnot = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.075, 0.036),
    tieMat,
  );
  tieKnot.position.set(0, 0.26, 0.184);
  const tieBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.33, 0.032),
    tieMat,
  );
  tieBlade.position.set(0, 0.07, 0.182);
  tieGroup.add(tieKnot, tieBlade);
  torsoGroup.add(tieGroup);

  const badgeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.095, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.18 }),
  );
  badgeMesh.position.set(0.15, 0.16, 0.182);
  badgeMesh.visible = false;
  torsoGroup.add(badgeMesh);

  const btnGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8);
  btnGeo.rotateX(Math.PI / 2);
  [-0.08, -0.19].forEach((by) => {
    const btn = new THREE.Mesh(btnGeo, metalMat);
    btn.position.set(0, by, 0.178);
    torsoGroup.add(btn);
  });

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.115, 0.13, 10),
    skinMat,
  );
  neck.position.set(0, 0.37, 0);
  torsoGroup.add(neck);

  // Schedule-I rounded stylized head (smooth cranium + curved face wrap, NO barcode)
  const head = new THREE.Group();
  head.position.set(0, 1.63, 0);
  bodyPivot.add(head);

  const skullCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.228, 0.21, 0.27, 12),
    backMat,
  );
  skullCore.castShadow = true;
  skullCore.receiveShadow = true;
  const crownDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    skinMat,
  );
  crownDome.position.y = 0.135;
  crownDome.scale.set(1, 0.68, 1);
  crownDome.castShadow = true;
  const jawDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 12, 6, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    skinMat,
  );
  jawDome.position.y = -0.135;
  jawDome.scale.set(1, 0.52, 1);
  const faceArc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.233, 0.215, 0.27, 10, 1, true, -0.78, 1.56),
    faceMat,
  );
  head.add(skullCore, crownDome, jawDome, faceArc);

  const earGeo = new THREE.SphereGeometry(0.052, 8, 6);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.scale.set(0.6, 1.15, 0.8);
  leftEar.position.set(-0.225, 0, -0.01);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.scale.set(0.6, 1.15, 0.8);
  rightEar.position.set(0.225, 0, -0.01);
  head.add(leftEar, rightEar);

  // Wardrobe accessories on head
  const sunglassesMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.085, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.8, roughness: 0.15 }),
  );
  sunglassesMesh.position.set(0, 0.04, 0.22);
  sunglassesMesh.visible = false;
  head.add(sunglassesMesh);

  const maskMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.13, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x67e8f9, roughness: 0.65 }),
  );
  maskMesh.position.set(0, -0.1, 0.21);
  maskMesh.visible = false;
  head.add(maskMesh);

  const hatMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.245, 0.255, 0.13, 12),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 }),
  );
  hatMesh.position.set(0, 0.24, 0.02);
  hatMesh.visible = false;
  head.add(hatMesh);

  const createArm = (sideX: number, withBriefcase: boolean) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(sideX, 1.28, 0);

    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 8, 6),
      suitMat,
    );
    shoulder.position.y = -0.025;
    shoulder.castShadow = true;
    armGroup.add(shoulder);

    const upperSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.084, 0.26, 8),
      suitMat,
    );
    upperSleeve.position.y = -0.16;
    upperSleeve.castShadow = true;
    armGroup.add(upperSleeve);

    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(0, -0.29, 0);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), suitMat);
    const lowerSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.068, 0.23, 8),
      suitMat,
    );
    lowerSleeve.position.y = -0.11;
    lowerSleeve.castShadow = true;
    forearmGroup.add(elbow, lowerSleeve);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.045, 8),
      shirtMat,
    );
    cuff.position.y = -0.22;
    forearmGroup.add(cuff);

    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 6),
      gloveMat,
    );
    hand.scale.set(0.95, 1.15, 0.9);
    hand.position.y = -0.29;
    hand.castShadow = true;
    forearmGroup.add(hand);

    let briefcase: THREE.Group | undefined;
    if (withBriefcase) {
      briefcase = new THREE.Group();
      briefcase.position.set(0.06, -0.44, 0.04);

      const caseBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.34, 0.46),
        new THREE.MeshStandardMaterial({
          color: 0x18181b,
          roughness: 0.32,
          metalness: 0.4,
        }),
      );
      caseBody.castShadow = true;
      briefcase.add(caseBody);

      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.08, 0.14),
        metalMat,
      );
      handle.position.y = 0.2;
      briefcase.add(handle);

      briefcase.visible = false;
      forearmGroup.add(briefcase);
    }

    armGroup.add(forearmGroup);
    return { armGroup, forearmGroup, briefcase };
  };

  const left = createArm(0.38, false);
  const right = createArm(-0.38, true);
  bodyPivot.add(left.armGroup, right.armGroup);

  // Attach toggleable weapons to right forearm hand
  const weapons: Record<string, THREE.Group> = {};
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.25 });
  const darkGunMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.65, roughness: 0.35 });
  const woodBatMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.55 });

  // Bat
  const bat = new THREE.Group();
  bat.position.set(0, -0.32, 0.1);
  bat.rotation.x = Math.PI * 0.42;
  const batShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.82, 10), woodBatMat);
  batShaft.position.y = 0.32;
  bat.add(batShaft);
  bat.visible = false;
  right.forearmGroup.add(bat);
  weapons['weapon-bat'] = bat;

  // Revolver
  const revolver = new THREE.Group();
  revolver.position.set(0, -0.36, 0.12);
  revolver.rotation.x = Math.PI * 0.5;
  revolver.scale.setScalar(1.28);
  const revGrip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.15, 0.08), woodBatMat);
  revGrip.position.set(0, 0.03, 0.025);
  const revFrame = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.075), steelMat);
  revFrame.position.set(0, 0.1, -0.035);
  const revCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.08, 10),
    darkGunMat,
  );
  revCylinder.position.set(0, 0.12, -0.04);
  const revBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.024, 0.22, 8),
    steelMat,
  );
  revBarrel.position.set(0, 0.25, -0.05);

  const revHammer = new THREE.Mesh(
    new THREE.BoxGeometry(0.016, 0.034, 0.022),
    steelMat,
  );
  revHammer.position.set(0, 0.048, -0.065);
  const revMuzzleTip = new THREE.Object3D();
  revMuzzleTip.position.set(0, 0.365, -0.05);

  revolver.add(revGrip, revFrame, revCylinder, revBarrel, revHammer, revMuzzleTip);
  revolver.userData.muzzleTip = revMuzzleTip;
  revolver.userData.hammer = revHammer;
  revolver.visible = false;
  right.forearmGroup.add(revolver);
  weapons['weapon-revolver'] = revolver;

  // Detailed 9mm Pistol + detachable tactical Suppressor
  const { pistol, suppressor, slideGroup } = buildPistolModel();
  pistol.position.set(0, -0.37, 0.12);
  pistol.rotation.x = Math.PI * 0.5;
  pistol.scale.setScalar(1.42);
  pistol.visible = false;
  right.forearmGroup.add(pistol);
  weapons['weapon-pistol'] = pistol;

  return {
    root,
    bodyPivot,
    head,
    leftArm: left.armGroup,
    rightArm: right.armGroup,
    leftForearm: left.forearmGroup,
    rightForearm: right.forearmGroup,
    leftLeg,
    rightLeg,
    leftShin: leftLegBuilt.shinGroup,
    rightShin: rightLegBuilt.shinGroup,
    briefcase: right.briefcase,
    weapons,
    pistolSuppressor: suppressor,
    pistolSlide: slideGroup,
    revolverHammer: revHammer,
    walkPhase: 0,
    suitMat,
    pantsMat,
    tieGroup,
    sunglassesMesh,
    maskMesh,
    hatMesh,
    badgeMesh,
  };
}

export function buildNPC(style: NpcStyle, anisotropy: number): CharacterRig {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const clothRoughness =
    style.wealthClass === 'rich' ? 0.54 : style.wealthClass === 'poor' ? 0.94 : 0.74;
  const skinMat = new THREE.MeshStandardMaterial({
    color: style.skinHex,
    roughness: 0.65,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: style.shirtHex,
    roughness: clothRoughness,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: style.pantsHex,
    roughness: Math.min(0.96, clothRoughness + 0.04),
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    roughness: 0.45,
  });

  const faceTex = createNpcFaceTexture(
    style.skinHex,
    style.eyeHex ?? '#3b82f6',
    Boolean(style.hasStache),
    Boolean(style.hasGlasses),
    anisotropy,
  );
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 16),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const makeLeg = (sx: number) => {
    const g = new THREE.Group();
    g.position.set(sx, 0.7, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.088, 0.32, 8), pantsMat);
    thigh.position.y = -0.16;
    thigh.castShadow = true;
    g.add(thigh);

    const shin = new THREE.Group();
    shin.position.set(0, -0.32, 0);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.086, 8, 6), pantsMat);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.064, 0.28, 8), pantsMat);
    calf.position.y = -0.14;
    calf.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.28), shoeMat);
    shoe.position.set(0, -0.315, 0.04);
    shin.add(knee, calf, shoe);
    g.add(shin);
    return { g, shin };
  };
  const leftLegBuilt = makeLeg(-0.13);
  const rightLegBuilt = makeLeg(0.13);
  const leftLeg = leftLegBuilt.g;
  const rightLeg = rightLegBuilt.g;
  bodyPivot.add(leftLeg, rightLeg);

  // Smooth rounded stylized Schedule-I torso + trouser waist belt with silver buckle
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.62, 10), shirtMat);
  torso.scale.set(1.06, 1, 0.64);
  torso.position.set(0, 1.04, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  const bloodWoundMat = new THREE.MeshStandardMaterial({
    color: 0x7f0d12,
    emissive: 0x3b0406,
    emissiveIntensity: 0.25,
    roughness: 0.16,
    metalness: 0.08,
  });
  const bloodWounds = new THREE.Group();
  const frontWound = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 6), bloodWoundMat);
  frontWound.position.set(0.03, 1.09, 0.125);
  frontWound.scale.set(1.25, 1.45, 0.36);
  const backWound = new THREE.Mesh(new THREE.SphereGeometry(0.145, 8, 6), bloodWoundMat);
  backWound.position.set(-0.02, 1.08, -0.128);
  backWound.scale.set(1.35, 1.65, 0.36);
  const shoulderSplatter = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), bloodWoundMat);
  shoulderSplatter.position.set(-0.14, 1.24, 0.1);
  shoulderSplatter.scale.set(1.1, 1.2, 0.45);
  const headWound = new THREE.Mesh(new THREE.SphereGeometry(0.095, 7, 6), bloodWoundMat);
  headWound.position.set(0.04, 1.59, 0.165);
  headWound.scale.set(1.1, 1.25, 0.45);
  bloodWounds.add(frontWound, backWound, shoulderSplatter, headWound);
  bloodWounds.visible = false;
  bodyPivot.add(bloodWounds);

  const beltMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.232, 0.232, 0.075, 10),
    new THREE.MeshStandardMaterial({ color: style.isPolice ? 0x0f172a : 0x1c1917, roughness: 0.45 }),
  );
  beltMesh.scale.set(1.06, 1, 0.66);
  beltMesh.position.set(0, 0.74, 0);
  const buckleMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.07, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.22 }),
  );
  buckleMesh.position.set(0, 0.74, 0.155);
  bodyPivot.add(beltMesh, buckleMesh);

  if (style.isPolice) {
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.09, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }),
    );
    badge.position.set(0.14, 1.18, 0.158);
    bodyPivot.add(badge);
  }

  if (style.hasTie) {
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const tieMat = new THREE.MeshStandardMaterial({
      color: style.tieHex ?? '#b91c1c',
      roughness: 0.35,
      metalness: 0.12,
    });
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.06), collarMat);
    collar.position.set(0, 1.32, 0.145);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.34, 0.035), tieMat);
    tie.position.set(0, 1.13, 0.158);
    bodyPivot.add(collar, tie);
  }

  const head = new THREE.Group();
  head.position.set(0, 1.59, 0);
  bodyPivot.add(head);

  const skullCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.222, 0.204, 0.26, 10),
    skinMat,
  );
  skullCore.castShadow = true;
  const crownDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.222, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
    skinMat,
  );
  crownDome.position.y = 0.13;
  crownDome.scale.set(1, 0.66, 1);
  const jawDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.204, 10, 5, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    skinMat,
  );
  jawDome.position.y = -0.13;
  jawDome.scale.set(1, 0.5, 1);
  const faceArc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.228, 0.21, 0.26, 10, 1, true, -0.78, 1.56),
    faceMat,
  );
  head.add(skullCore, crownDome, jawDome, faceArc);

  if (style.hairHex) {
    const hairMat = new THREE.MeshStandardMaterial({
      color: style.hairHex,
      roughness: 0.82,
    });
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.236, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hairCap.position.set(0, 0.125, -0.015);
    hairCap.scale.set(1.02, 0.78, 1.04);
    const hairBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.228, 0.22, 0.22, 10, 1, false, Math.PI * 0.55, Math.PI * 0.9),
      hairMat,
    );
    hairBack.position.set(0, 0.04, -0.01);
    head.add(hairCap, hairBack);
  }

  if (style.hatHex || style.isPolice) {
    const hatMat = new THREE.MeshStandardMaterial({
      color: style.isPolice ? 0x1e293b : style.hatHex,
      roughness: 0.65,
    });
    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.242, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hatMat,
    );
    capCrown.position.y = 0.145;
    capCrown.scale.set(1.02, 0.76, 1.04);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.24, 0.032, 10, 1, false, -0.7, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.3 }),
    );
    visor.position.set(0, 0.16, 0.11);
    head.add(capCrown, visor);
  }

  const makeStump = (sx: number, sy: number, sz: number, radius: number) => {
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    const meat = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.92, 0.09, 8),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.35, metalness: 0.05 }),
    );
    const bone = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.36, radius * 0.36, 0.11, 6),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 }),
    );
    sg.add(meat, bone);
    sg.visible = false;
    bodyPivot.add(sg);
    return sg;
  };

  const stumps: Record<LimbId, THREE.Group> = {
    head: makeStump(0, 1.38, 0, 0.11),
    leftArm: makeStump(-0.3, 1.24, 0, 0.085),
    rightArm: makeStump(0.3, 1.24, 0, 0.085),
    leftLeg: makeStump(-0.13, 0.68, 0, 0.095),
    rightLeg: makeStump(0.13, 0.68, 0, 0.095),
  };
  stumps.leftArm.rotation.z = Math.PI / 2;
  stumps.rightArm.rotation.z = -Math.PI / 2;

  const makeArm = (sx: number) => {
    const g = new THREE.Group();
    g.position.set(sx, 1.26, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), shirtMat);
    shoulder.position.y = -0.02;
    const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.24, 8), shirtMat);
    upperSleeve.position.y = -0.14;
    upperSleeve.castShadow = true;
    g.add(shoulder, upperSleeve);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.26, 0);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), skinMat);
    const lowerSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.058, 0.22, 8), skinMat);
    lowerSleeve.position.y = -0.11;
    lowerSleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), skinMat);
    hand.position.y = -0.24;
    forearm.add(elbow, lowerSleeve, hand);
    g.add(forearm);
    return { g, forearm };
  };
  const leftArmBuilt = makeArm(-0.34);
  const rightArmBuilt = makeArm(0.34);
  const leftArm = leftArmBuilt.g;
  const rightArm = rightArmBuilt.g;
  bodyPivot.add(leftArm, rightArm);

  // Smartphone prop held to right ear when calling the police
  const phone = new THREE.Group();
  phone.position.set(-0.02, -0.25, 0.035);
  phone.rotation.set(0.1, 0, 0.12);
  const phoneBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.13, 0.018),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.65 }),
  );
  const phoneScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.054, 0.104, 0.005),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.75,
      roughness: 0.15,
    }),
  );
  phoneScreen.position.z = 0.01;
  phone.add(phoneBody, phoneScreen);
  phone.visible = false;
  rightArmBuilt.forearm.add(phone);

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftForearm: leftArmBuilt.forearm,
    rightForearm: rightArmBuilt.forearm,
    leftLeg,
    rightLeg,
    leftShin: leftLegBuilt.shin,
    rightShin: rightLegBuilt.shin,
    contactShadow,
    stumps,
    style,
    phone,
    skinMat,
    shirtMat,
    pantsMat,
    walkPhase: Math.random() * Math.PI * 2,
    bloodWounds,
  };
}

export function syncCharacterDismemberment(
  rig: CharacterRig,
  severed: SeveredLimbMap,
  showShadow = true,
) {
  rig.head.visible = !severed.head;
  rig.leftArm.visible = !severed.leftArm;
  rig.rightArm.visible = !severed.rightArm;
  rig.leftLeg.visible = !severed.leftLeg;
  rig.rightLeg.visible = !severed.rightLeg;
  if (rig.stumps) {
    rig.stumps.head.visible = severed.head;
    rig.stumps.leftArm.visible = severed.leftArm;
    rig.stumps.rightArm.visible = severed.rightArm;
    rig.stumps.leftLeg.visible = severed.leftLeg;
    rig.stumps.rightLeg.visible = severed.rightLeg;
  }
  if (rig.contactShadow) {
    rig.contactShadow.visible = showShadow;
  }
}

export function buildSeveredLimbMesh(
  style: NpcStyle | undefined,
  limbId: LimbId,
  anisotropy: number,
): THREE.Group {
  const g = new THREE.Group();
  const s: NpcStyle = style ?? {
    skinHex: '#efc39f',
    shirtHex: '#0284c7',
    pantsHex: '#1e293b',
  };
  const skinMat = new THREE.MeshStandardMaterial({ color: s.skinHex, roughness: 0.65 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: s.shirtHex, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: s.pantsHex, roughness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.45 });
  const goreMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.32 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });

  if (limbId === 'head') {
    const faceTex = createNpcFaceTexture(
      s.skinHex,
      s.eyeHex ?? '#3b82f6',
      Boolean(s.hasStache),
      Boolean(s.hasGlasses),
      anisotropy,
    );
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const skull = new THREE.Mesh(
      new THREE.CylinderGeometry(0.215, 0.2, 0.25, 10),
      skinMat,
    );
    skull.castShadow = true;
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
      skinMat,
    );
    crown.position.y = 0.125;
    crown.scale.set(1, 0.66, 1);
    const faceArc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.218, 0.203, 0.25, 10, 1, true, -0.78, 1.56),
      faceMat,
    );
    const neckGore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.08, 8), goreMat);
    neckGore.position.y = -0.16;
    const neckBone = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 6), boneMat);
    neckBone.position.y = -0.18;
    g.add(skull, crown, faceArc, neckGore, neckBone);

    if (s.hairHex) {
      const hairMat = new THREE.MeshStandardMaterial({ color: s.hairHex, roughness: 0.82 });
      const hairTop = new THREE.Mesh(
        new THREE.SphereGeometry(0.228, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
        hairMat,
      );
      hairTop.position.y = 0.12;
      hairTop.scale.set(1.02, 0.78, 1.04);
      g.add(hairTop);
    }
    if (s.hatHex || s.isPolice) {
      const hatMat = new THREE.MeshStandardMaterial({
        color: s.isPolice ? 0x1e293b : s.hatHex,
        roughness: 0.65,
      });
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.232, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52),
        hatMat,
      );
      cap.position.y = 0.125;
      cap.scale.set(1.02, 0.76, 1.04);
      g.add(cap);
    }
  } else if (limbId === 'leftArm' || limbId === 'rightArm') {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.065, 0.42, 8), shirtMat);
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), skinMat);
    hand.position.y = -0.24;
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 8), goreMat);
    stump.position.y = 0.22;
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.07, 6), boneMat);
    bone.position.y = 0.24;
    g.add(sleeve, hand, stump, bone);
  } else {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.068, 0.56, 8), pantsMat);
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.27), shoeMat);
    shoe.position.set(0, -0.32, 0.035);
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 8), goreMat);
    stump.position.y = 0.29;
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 6), boneMat);
    bone.position.y = 0.31;
    g.add(leg, shoe, stump, bone);
  }

  return g;
}

export function applyRagdollPose(rig: CharacterRig, limbs: RagdollLimbAngles) {
  rig.bodyPivot.position.y = 0;
  rig.bodyPivot.rotation.set(limbs.torsoPitch, 0, limbs.torsoRoll);
  rig.head.rotation.set(limbs.headX, 0, limbs.headZ);
  rig.leftArm.rotation.set(limbs.leftArmX, 0, limbs.leftArmZ);
  rig.rightArm.rotation.set(limbs.rightArmX, 0, limbs.rightArmZ);
  rig.leftLeg.rotation.set(limbs.leftLegX, 0, limbs.leftLegZ);
  rig.rightLeg.rotation.set(limbs.rightLegX, 0, limbs.rightLegZ);
  if (rig.leftForearm) rig.leftForearm.rotation.set(limbs.leftElbowX ?? 0, 0, 0);
  if (rig.rightForearm) rig.rightForearm.rotation.set(limbs.rightElbowX ?? 0, 0, 0);
  if (rig.leftShin) rig.leftShin.rotation.set(limbs.leftKneeX ?? 0, 0, 0);
  if (rig.rightShin) rig.rightShin.rotation.set(limbs.rightKneeX ?? 0, 0, 0);
}

export function animateCharacterRig(
  rig: CharacterRig,
  dt: number,
  speed: number,
  isCrouch: boolean,
  isGrounded: boolean,
  hasBriefcase = false,
  punchProgress = 0,
  isCarrying = false,
  equippedWeapon: string | null = null,
  pistolSuppressed = false,
  isAiming = false,
  stumbleTimer = 0,
  isSurrendering = false,
  isCallingPolice = false,
) {
  const moving = speed > 0.25 && !isSurrendering && !isCallingPolice;
  if (rig.phone) {
    rig.phone.visible = isCallingPolice && !isSurrendering;
  }
  const freq = speed > 6.5 ? 12.5 : 8.5;
  if (moving && isGrounded) {
    rig.walkPhase += dt * freq;
  } else if (!moving) {
    rig.walkPhase += dt * 2.0;
  }

  const stumbling = stumbleTimer > 0;
  if (isSurrendering) {
    rig.walkPhase += dt * 4.5;
    const tremble = Math.sin(rig.walkPhase * 3.1) * 0.035;
    const headShake = Math.sin(rig.walkPhase * 2.3) * 0.06;
    rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, -0.34, 10, dt);
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, 0.06, 10, dt);
    rig.bodyPivot.rotation.y = THREE.MathUtils.damp(rig.bodyPivot.rotation.y, 0, 10, dt);
    rig.bodyPivot.rotation.z = THREE.MathUtils.damp(rig.bodyPivot.rotation.z, 0, 10, dt);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, -0.1, 10, dt);
    rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, headShake, 12, dt);
    rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, 0, 10, dt);
    // Knees on ground, shins tucked cleanly backward
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -0.05, 10, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.05, 10, dt);
    rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, 0, 10, dt);
    rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0, 10, dt);
    if (rig.leftShin) rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, 1.52, 10, dt);
    if (rig.rightShin) rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, 1.52, 10, dt);
    // Both arms raised high overhead with subtle fearful tremor
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -Math.PI * 0.92 + tremble, 12, dt);
    rig.leftArm.rotation.y = THREE.MathUtils.damp(rig.leftArm.rotation.y, 0, 12, dt);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.3 + tremble * 0.5, 12, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -Math.PI * 0.92 - tremble, 12, dt);
    rig.rightArm.rotation.y = THREE.MathUtils.damp(rig.rightArm.rotation.y, 0, 12, dt);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.3 - tremble * 0.5, 12, dt);
    if (rig.leftForearm) rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.28, 12, dt);
    if (rig.rightForearm) rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.28, 12, dt);
    if (rig.briefcase) rig.briefcase.visible = false;
    if (rig.phone) rig.phone.visible = false;
    return;
  }
  if (isCallingPolice) {
    rig.walkPhase += dt * 3.8;
    const talkNod = Math.sin(rig.walkPhase * 2.6) * 0.04;
    const nervousSway = Math.sin(rig.walkPhase * 1.3) * 0.03;
    rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, 0, 12, dt);
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, 0.04, 10, dt);
    rig.bodyPivot.rotation.y = THREE.MathUtils.damp(rig.bodyPivot.rotation.y, nervousSway, 10, dt);
    rig.bodyPivot.rotation.z = THREE.MathUtils.damp(rig.bodyPivot.rotation.z, 0, 10, dt);
    // Head tilted slightly toward the phone held against the right ear
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, talkNod, 12, dt);
    rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, -0.1, 10, dt);
    rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, -0.12, 10, dt);
    // Standing legs planted
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 12, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 12, dt);
    rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, 0, 12, dt);
    rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0, 12, dt);
    if (rig.leftShin) rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, 0, 12, dt);
    if (rig.rightShin) rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, 0, 12, dt);
    // Right arm raised sharply with forearm bent back so phone sits against right ear
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -2.25, 14, dt);
    rig.rightArm.rotation.y = THREE.MathUtils.damp(rig.rightArm.rotation.y, -0.25, 14, dt);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, -0.28, 14, dt);
    if (rig.rightForearm) {
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -1.75, 14, dt);
    }
    // Left arm gesturing nervously in front
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.35 + talkNod * 1.5, 10, dt);
    rig.leftArm.rotation.y = THREE.MathUtils.damp(rig.leftArm.rotation.y, 0, 10, dt);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.14, 10, dt);
    if (rig.leftForearm) {
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, -0.65, 10, dt);
    }
    if (rig.briefcase) rig.briefcase.visible = false;
    return;
  }
  const targetBodyY = isCrouch ? -0.26 : stumbling ? -0.08 : 0;
  const targetLeanX = isCrouch ? 0.22 : stumbling ? 0.3 : speed > 6.5 && !isAiming ? 0.14 : 0;
  const targetLeanZ = stumbling ? Math.sin(rig.walkPhase * 1.9) * 0.18 : 0;
  rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, targetBodyY, 14, dt);
  rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, targetLeanX, 12, dt);
  rig.bodyPivot.rotation.z = THREE.MathUtils.damp(rig.bodyPivot.rotation.z, targetLeanZ, 12, dt);
  rig.head.rotation.x = THREE.MathUtils.damp(
    rig.head.rotation.x,
    isAiming ? -0.04 : stumbling ? 0.22 : 0,
    14,
    dt,
  );
  rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, isAiming ? 0.14 : 0, 14, dt);
  rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, 0, 14, dt);
  rig.leftArm.rotation.z = THREE.MathUtils.damp(
    rig.leftArm.rotation.z,
    stumbling ? -0.38 : 0,
    14,
    dt,
  );
  rig.rightArm.rotation.z = THREE.MathUtils.damp(
    rig.rightArm.rotation.z,
    isAiming ? 0.04 : stumbling ? 0.38 : 0,
    14,
    dt,
  );
  rig.rightArm.rotation.y = THREE.MathUtils.damp(rig.rightArm.rotation.y, isAiming ? 0.1 : 0, 14, dt);
  rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, 0, 14, dt);
  rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0, 14, dt);

  const isFirearm = equippedWeapon === 'weapon-pistol' || equippedWeapon === 'weapon-revolver';
  const isRevolver = equippedWeapon === 'weapon-revolver';
  const isBat = equippedWeapon === 'weapon-bat';

  let targetLeftKnee = isCrouch ? 0.48 : 0;
  let targetRightKnee = isCrouch ? 0.48 : 0;
  let targetLeftElbow = isCarrying ? -0.75 : -0.14;
  let targetRightElbow = isCarrying ? -0.75 : isAiming ? -0.08 : -0.14;

  if (!isGrounded) {
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0.45, 12, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -0.35, 12, dt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.6, 12, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0.4, 12, dt);
    targetLeftKnee = 0.65;
    targetRightKnee = 0.35;
    targetLeftElbow = -0.45;
    targetRightElbow = -0.45;
  } else if (moving) {
    const amp = Math.min(speed / 5.5, 1.15) * (isCrouch ? 0.45 : isAiming ? 0.48 : 0.72);
    const swing = Math.sin(rig.walkPhase) * amp;
    const armPhase = Math.cos(rig.walkPhase);
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    // Realistic knee bend when leg passes forward/upward during stride
    targetLeftKnee = Math.max(isCrouch ? 0.45 : 0.04, Math.max(0, -armPhase) * 0.68 * (amp / 0.72));
    targetRightKnee = Math.max(isCrouch ? 0.45 : 0.04, Math.max(0, armPhase) * 0.68 * (amp / 0.72));

    if (isCarrying) {
      rig.leftArm.rotation.x = -1.1;
      rig.rightArm.rotation.x = -1.1;
    } else if (isAiming && isFirearm) {
      // Two-handed tactical shooting stance while moving
      const aimSway = Math.sin(rig.walkPhase) * 0.025;
      rig.rightArm.rotation.x = -Math.PI * 0.46 + aimSway;
      rig.rightArm.rotation.y = -0.06;
      rig.rightArm.rotation.z = -0.04;
      rig.leftArm.rotation.x = -Math.PI * 0.44 + aimSway;
      rig.leftArm.rotation.y = 0.44;
      rig.leftArm.rotation.z = 0.26;
      targetRightElbow = -0.10;
      targetLeftElbow = -0.36;
    } else if (isAiming) {
      rig.rightArm.rotation.x = -Math.PI * 0.45;
      rig.leftArm.rotation.x = -swing * 0.45;
    } else if (isFirearm) {
      // Low-ready forward combat carry when armed but not aiming
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.42, 14, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.18, 14, dt);
      targetRightElbow = -0.32;
      rig.leftArm.rotation.x = -swing * 0.82;
      targetLeftElbow = -0.25 - Math.max(0, -swing) * 0.45;
    } else {
      rig.leftArm.rotation.x = -swing * 0.82;
      rig.rightArm.rotation.x = hasBriefcase ? swing * 0.25 + 0.12 : swing * 0.82;
      targetLeftElbow = -0.25 - Math.max(0, -swing) * 0.45;
      if (!hasBriefcase) {
        targetRightElbow = -0.25 - Math.max(0, swing) * 0.45;
      }
    }
    rig.bodyPivot.position.y += Math.abs(armPhase) * (isAiming ? 0.015 : 0.042);
  } else {
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, isCrouch ? -0.32 : 0, 12, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, isCrouch ? -0.32 : 0, 12, dt);

    if (isCarrying) {
      rig.leftArm.rotation.x = -1.15;
      rig.rightArm.rotation.x = -1.15;
    } else if (isAiming && isFirearm) {
      // Disciplined two-handed Isosceles/Weaver stance
      rig.rightArm.rotation.x = -Math.PI * 0.46;
      rig.rightArm.rotation.y = -0.06;
      rig.rightArm.rotation.z = -0.04;
      rig.leftArm.rotation.x = -Math.PI * 0.44;
      rig.leftArm.rotation.y = 0.44;
      rig.leftArm.rotation.z = 0.26;
      targetRightElbow = -0.10;
      targetLeftElbow = -0.36;
    } else if (isAiming) {
      rig.rightArm.rotation.x = -Math.PI * 0.45;
      rig.leftArm.rotation.x = 0;
    } else if (isFirearm) {
      // Restful low-ready handgun hold at waist
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.42, 14, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.18, 14, dt);
      targetRightElbow = -0.32;
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, Math.sin(rig.walkPhase) * 0.03, 10, dt);
    } else {
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, Math.sin(rig.walkPhase) * 0.03, 10, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(
        rig.rightArm.rotation.x,
        hasBriefcase ? 0.08 : -Math.sin(rig.walkPhase) * 0.03,
        10,
        dt,
      );
    }
  }

  if (rig.leftShin) {
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, targetLeftKnee, 14, dt);
  }
  if (rig.rightShin) {
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, targetRightKnee, 14, dt);
  }
  if (rig.leftForearm) {
    rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, targetLeftElbow, 16, dt);
  }
  if (rig.rightForearm) {
    rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, targetRightElbow, 16, dt);
  }

  if (punchProgress > 0) {
    if (isFirearm) {
      // Snappy physics-based gunshot recoil curve: explosive snap in first 18%, smooth spring decay return
      const snap = punchProgress < 0.18
        ? Math.sin((punchProgress / 0.18) * Math.PI * 0.5)
        : Math.pow(Math.max(0, 1 - (punchProgress - 0.18) / 0.82), 2.2);
      const recoilMag = isRevolver ? 0.44 : 0.28;

      if (isAiming) {
        // Aiming recoil: muzzle flips sharply upward, two-handed grip absorbs impulse
        rig.rightArm.rotation.x = -Math.PI * 0.46 - recoilMag * snap;
        if (rig.rightForearm) rig.rightForearm.rotation.x = -0.10 - recoilMag * 0.85 * snap;
        rig.rightArm.rotation.z = -0.04 - 0.08 * snap;

        rig.leftArm.rotation.x = -Math.PI * 0.44 - recoilMag * 0.72 * snap;
        if (rig.leftForearm) rig.leftForearm.rotation.x = -0.36 - recoilMag * 0.65 * snap;

        rig.bodyPivot.rotation.x += (isRevolver ? 0.085 : 0.055) * snap;
        rig.bodyPivot.rotation.y = -0.12 - 0.08 * snap;
        rig.bodyPivot.position.y -= (isRevolver ? 0.028 : 0.018) * snap;
        rig.head.rotation.x -= 0.06 * snap;
      } else {
        // Hipfire gunshot: point-shooting presentation forward with explosive vertical barrel lift
        const hipBaseX = -1.24;
        const hipElbow = -0.38;
        const hipRecoil = isRevolver ? 0.52 : 0.36;

        rig.rightArm.rotation.x = hipBaseX - hipRecoil * snap;
        if (rig.rightForearm) rig.rightForearm.rotation.x = hipElbow - hipRecoil * 0.8 * snap;
        rig.rightArm.rotation.z = 0.12 + 0.14 * snap;

        rig.leftArm.rotation.x = -0.48;
        if (rig.leftForearm) rig.leftForearm.rotation.x = -0.42;

        rig.bodyPivot.rotation.x += 0.07 * snap;
        rig.bodyPivot.rotation.y = -0.18 * snap;
        rig.head.rotation.x -= 0.05 * snap;
      }

      // Mechanical weapon action: pistol slide blowback & revolver hammer kick
      if (rig.pistolSlide) {
        rig.pistolSlide.position.y = -0.042 * snap;
      }
      if (rig.revolverHammer) {
        rig.revolverHammer.rotation.x = 0.65 * snap;
      }
    } else if (isBat) {
      // Baseball bat full-body slugger swing
      const swingArc = Math.sin(punchProgress * Math.PI);
      rig.rightArm.rotation.x = -Math.PI * 0.35 - 1.2 * swingArc;
      rig.rightArm.rotation.y = -0.8 + 1.6 * swingArc;
      if (rig.rightForearm) rig.rightForearm.rotation.x = -0.45 * (1 - swingArc);
      rig.bodyPivot.rotation.y = -0.55 + 1.1 * swingArc;
    } else {
      // Bare-knuckle boxing cross punch
      const punchArc = Math.sin(punchProgress * Math.PI);
      rig.rightArm.rotation.x = -Math.PI * 0.52 * punchArc;
      if (rig.rightForearm) rig.rightForearm.rotation.x = -0.25 * (1 - punchArc);
      rig.leftArm.rotation.x = -0.75;
      rig.bodyPivot.rotation.y = -0.45 * punchArc;
    }
  } else {
    // Reset weapon slide & hammer when not firing
    if (rig.pistolSlide) rig.pistolSlide.position.y = 0;
    if (rig.revolverHammer) rig.revolverHammer.rotation.x = 0;

    rig.bodyPivot.rotation.y = THREE.MathUtils.damp(
      rig.bodyPivot.rotation.y,
      isAiming ? -0.12 : moving ? Math.sin(rig.walkPhase) * 0.05 : 0,
      14,
      dt,
    );
  }

  if (rig.briefcase) {
    rig.briefcase.visible = hasBriefcase && !isCarrying && !equippedWeapon;
  }
  if (rig.weapons) {
    Object.entries(rig.weapons).forEach(([id, mesh]) => {
      mesh.visible = !isCarrying && id === equippedWeapon;
    });
    const pistolMesh = rig.weapons['weapon-pistol'];
    if (pistolMesh) {
      const targetRotX = (isAiming || (punchProgress > 0 && isFirearm)) ? Math.PI * 0.98 : Math.PI * 0.5;
      pistolMesh.rotation.x = THREE.MathUtils.damp(pistolMesh.rotation.x, targetRotX, 22, dt);
    }
    const revMesh = rig.weapons['weapon-revolver'];
    if (revMesh) {
      const targetRotX = (isAiming || (punchProgress > 0 && isFirearm)) ? Math.PI * 0.98 : Math.PI * 0.5;
      revMesh.rotation.x = THREE.MathUtils.damp(revMesh.rotation.x, targetRotX, 22, dt);
    }
  }
  if (rig.pistolSuppressor) {
    rig.pistolSuppressor.visible =
      !isCarrying && equippedWeapon === 'weapon-pistol' && pistolSuppressed;
  }
}
