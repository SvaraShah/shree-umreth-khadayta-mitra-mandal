const MUTATING_OPERATORS = new Set([
  '$set',
  '$unset',
  '$rename',
  '$inc',
  '$min',
  '$max',
  '$mul',
  '$currentDate',
  '$addToSet',
  '$push',
  '$pull',
  '$pullAll',
  '$pop',
  '$bit',
]);

const DESTRUCTIVE_PIPELINE_STAGES = new Set([
  '$replaceRoot',
  '$replaceWith',
  '$project',
]);

function pathsOverlap(candidatePath, targetField) {
  return (
    candidatePath === targetField ||
    candidatePath.startsWith(`${targetField}.`) ||
    targetField.startsWith(`${candidatePath}.`)
  );
}

function collectObjectFieldTouches(
  obj,
  targetField,
  { isRename = false, isSetLike = false, isUnsetLike = false } = {}
) {
  const result = {
    touched: false,
    unsetOrRenamed: false,
    values: [],
  };

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return result;
  }

  for (const [key, val] of Object.entries(obj)) {
    if (isRename) {
      const dest = typeof val === 'string' ? val : '';
      if (pathsOverlap(key, targetField) || (dest && pathsOverlap(dest, targetField))) {
        result.touched = true;
        result.unsetOrRenamed = true;
      }
      continue;
    }

    if (pathsOverlap(key, targetField)) {
      result.touched = true;
      if (isUnsetLike) {
        result.unsetOrRenamed = true;
      } else if (isSetLike) {
        result.values.push(val);
      }
    }
  }

  return result;
}

/**
 * Inspects a Mongoose query update object or aggregation-pipeline update array
 * to determine whether and how it modifies a protected schema field.
 */
export function inspectUpdateField(
  update,
  targetField,
  { includeSetOnInsert = false } = {}
) {
  const summary = {
    touched: false,
    isPipeline: Array.isArray(update),
    unsafePipelineStage: false,
    unsetOrRenamed: false,
    values: [],
  };

  if (!update) {
    return summary;
  }

  if (Array.isArray(update)) {
    for (const stage of update) {
      if (!stage || typeof stage !== 'object') {
        continue;
      }

      for (const [stageOp, stageBody] of Object.entries(stage)) {
        if (DESTRUCTIVE_PIPELINE_STAGES.has(stageOp)) {
          summary.touched = true;
          summary.unsafePipelineStage = true;
          summary.unsetOrRenamed = true;
          continue;
        }

        if (stageOp === '$set' || stageOp === '$addFields') {
          const hit = collectObjectFieldTouches(stageBody, targetField, {
            isSetLike: true,
          });
          if (hit.touched) {
            summary.touched = true;
            summary.values.push(...hit.values);
          }
          continue;
        }

        if (stageOp === '$unset') {
          if (typeof stageBody === 'string' && pathsOverlap(stageBody, targetField)) {
            summary.touched = true;
            summary.unsetOrRenamed = true;
          } else if (
            Array.isArray(stageBody) &&
            stageBody.some(
              (path) => typeof path === 'string' && pathsOverlap(path, targetField)
            )
          ) {
            summary.touched = true;
            summary.unsetOrRenamed = true;
          } else if (stageBody && typeof stageBody === 'object') {
            const hit = collectObjectFieldTouches(stageBody, targetField, {
              isUnsetLike: true,
            });
            if (hit.touched) {
              summary.touched = true;
              summary.unsetOrRenamed = true;
            }
          }
        }
      }
    }

    return summary;
  }

  if (typeof update !== 'object') {
    return summary;
  }

  const implicitSet = {};
  for (const [key, val] of Object.entries(update)) {
    if (!key.startsWith('$')) {
      implicitSet[key] = val;
    }
  }

  if (Object.keys(implicitSet).length > 0) {
    const hit = collectObjectFieldTouches(implicitSet, targetField, {
      isSetLike: true,
    });
    if (hit.touched) {
      summary.touched = true;
      summary.values.push(...hit.values);
    }
  }

  const opsToInspect = [...MUTATING_OPERATORS];
  if (includeSetOnInsert) {
    opsToInspect.push('$setOnInsert');
  }

  for (const op of opsToInspect) {
    if (!update[op] || typeof update[op] !== 'object') {
      continue;
    }

    const hit = collectObjectFieldTouches(update[op], targetField, {
      isRename: op === '$rename',
      isSetLike: op === '$set' || op === '$setOnInsert',
      isUnsetLike: op !== '$set' && op !== '$setOnInsert',
    });

    if (hit.touched) {
      summary.touched = true;
      if (hit.unsetOrRenamed) {
        summary.unsetOrRenamed = true;
      }
      summary.values.push(...hit.values);
    }
  }

  return summary;
}
