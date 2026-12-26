import { buildCourts, buildStadium, buildDrivingPad, buildWestTrack } from './campus/sports.js';
import { buildPlaza, buildForecourt, buildRoundabout } from './campus/plaza.js';
import { buildLake } from './campus/lake.js';
import { buildSouthGate, buildFlags } from './campus/southGate.js';
import { buildMainBuilding, buildComprehensiveBuilding, buildFirstTeachingBuilding } from './campus/teaching.js';
import { buildLibraryAndGymnasium, buildCanteen } from './campus/facilities.js';
import { buildTrainingBuilding } from './campus/training.js';
import { buildCampusBlocks } from './campus/blocks.js';
import { buildDistantHills, buildStreetFurniture, buildGatePlanters, buildRoadDecals } from './campus/landscaping.js';

// Preserve the insertion order of meshes, collider records and batches. Each
// surveyed block applies its transform before the next builder adds geometry.
export function buildCampus(context) {
  buildCourts(context);
  buildPlaza(context);
  buildForecourt(context);
  buildRoundabout(context);
  buildStadium(context);
  context.structures.build('driving', buildDrivingPad, context);
  buildWestTrack(context);
  const { lakePts, bank6, lotusGrp } = buildLake(context);

  context.structures.build('hero_south_gate', buildSouthGate, context);
  const { flagDefs, windFlagMat, windFlagsMesh } = buildFlags(context);
  const { adminZ0, adminH } = context.structures.build('main', buildMainBuilding, context);
  context.structures.build('hero_rotunda', buildComprehensiveBuilding, context);
  const f1H = context.structures.build('first', buildFirstTeachingBuilding, context);
  buildLibraryAndGymnasium(context);
  context.structures.build('canteen', buildCanteen, context);
  context.structures.build('training', buildTrainingBuilding, context);
  buildCampusBlocks(context);

  buildDistantHills(context);
  const microPropCount = buildStreetFurniture(context);
  buildGatePlanters(context);
  buildRoadDecals(context);

  return { lakePts, bank6, lotusGrp, flagDefs, windFlagMat, windFlagsMesh, adminZ0, adminH, f1H, microPropCount };
}
