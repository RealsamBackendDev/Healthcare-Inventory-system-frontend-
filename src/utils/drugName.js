// Same rule as the backend: a batch belongs to a request line only when it is
// the same drug. Strength numbers, dosage-form words and salt words are
// ignored, so "Artemether/Lumefantrine 80/480mg" matches "Artemether/Lumefantrine".
// The generic name decides, because one generic can have many brands.

const FORM_WORDS = new Set([
  'tablet',
  'tablets',
  'tab',
  'tabs',
  'capsule',
  'capsules',
  'cap',
  'caps',
  'syrup',
  'suspension',
  'susp',
  'injection',
  'injectable',
  'inj',
  'infusion',
  'cream',
  'ointment',
  'drops',
  'drop',
  'eyedrops',
  'oral',
  'solution',
  'sol',
  'sachet',
  'sachets',
  'suppository',
  'suppositories',
  'powder',
  'granules',
  'gel',
  'lotion',
  'spray',
  'inhaler',
  'patch',
  'vial',
  'ampoule',
  'ampoules'
]);

const SALT_WORDS = new Set([
  'sodium',
  'potassium',
  'hydrochloride',
  'hcl',
  'hbr',
  'dihydrate',
  'monohydrate',
  'anhydrous',
  'hydrate',
  'sulphate',
  'sulfate',
  'base',
  'salt'
]);

export const normalizeDrugName = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((word) => word && !/^\d+(?:\.\d+)?(?:mg|mcg|g|ml|iu|l|kg|%)?$/.test(word))
    .filter((word) => !FORM_WORDS.has(word) && !SALT_WORDS.has(word))
    .join(' ')
    .trim();

export const stockMatchesItem = (option, item) => {
  if (!option || !item) {
    return false;
  }
  if (item.stateDrugId && option.stateDrugId === item.stateDrugId) {
    return true;
  }
  const target = normalizeDrugName(item.drugName || item.drug_name);
  if (!target) {
    return false;
  }
  return [option.genericName, option.drugName, option.brandName].some(
    (name) => normalizeDrugName(name) === target
  );
};
