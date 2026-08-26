import { UnitStatuses } from '@src/types/databaseSeedsType';

import {
  CB_RETAIL_MIGRATION_TO_DEVICE_SWAP,
  getUnitStatusDisplayStatus,
  getUnitStatusI18nKey,
  matchesStatusFilter,
  shouldTreatCbRetailAsDeviceSwap,
} from './getUnitStatusDisplayStatus';

/** Verbatim from the P-5CA units response for unit 147435. */
const API_STATUS = 'connected building retail migration completed';

describe('enum <-> API contract', () => {
  it('CB_RETAIL_MIGRATION_COMPLETED matches the API string exactly', () => {
    expect(UnitStatuses.CB_RETAIL_MIGRATION_COMPLETED).toBe(API_STATUS);
  });

  it('the map is keyed by the real API strings', () => {
    expect(CB_RETAIL_MIGRATION_TO_DEVICE_SWAP[API_STATUS as UnitStatuses]).toBe(
      UnitStatuses.DEVICE_SWAP_COMPLETED,
    );
  });
});

describe('shouldTreatCbRetailAsDeviceSwap', () => {
  it.each`
    isHsdRetail | hasMigration | expected
    ${true}     | ${false}     | ${true}
    ${true}     | ${true}      | ${false}
    ${false}    | ${false}     | ${false}
    ${false}    | ${true}      | ${false}
  `(
    'hsd=$isHsdRetail migration=$hasMigration -> $expected',
    ({ isHsdRetail, hasMigration, expected }) => {
      expect(shouldTreatCbRetailAsDeviceSwap(isHsdRetail, hasMigration)).toBe(expected);
    },
  );
});

describe('getUnitStatusDisplayStatus', () => {
  describe('HSD Retail + no migration -> device swap', () => {
    it.each`
      input                                         | expected
      ${UnitStatuses.CB_RETAIL_MIGRATION_CANCELED}  | ${UnitStatuses.DEVICE_SWAP_CANCELED}
      ${UnitStatuses.CB_RETAIL_MIGRATION_COMPLETED} | ${UnitStatuses.DEVICE_SWAP_COMPLETED}
      ${UnitStatuses.CB_RETAIL_MIGRATION_FAILED}    | ${UnitStatuses.DEVICE_SWAP_FAILED}
      ${UnitStatuses.CB_RETAIL_MIGRATION_PENDING}   | ${UnitStatuses.DEVICE_SWAP_PENDING}
    `('$input -> $expected', ({ input, expected }) => {
      expect(getUnitStatusDisplayStatus(input, false, true)).toBe(expected);
    });
  });

  it('keeps the CB retail status when a migration exists', () => {
    expect(
      getUnitStatusDisplayStatus(UnitStatuses.CB_RETAIL_MIGRATION_COMPLETED, true, true),
    ).toBe(UnitStatuses.CB_RETAIL_MIGRATION_COMPLETED);
  });

  it('keeps the CB retail status when the property is not HSD Retail', () => {
    expect(
      getUnitStatusDisplayStatus(UnitStatuses.CB_RETAIL_MIGRATION_COMPLETED, false, false),
    ).toBe(UnitStatuses.CB_RETAIL_MIGRATION_COMPLETED);
  });

  it.each`
    status
    ${UnitStatuses.CB_BULK_MIGRATION_COMPLETED}
    ${UnitStatuses.CB_BULK_MIGRATION_PENDING}
    ${UnitStatuses.INSTALL_COMPLETED}
    ${UnitStatuses.PENDING}
    ${UnitStatuses.READY}
    ${UnitStatuses.DEVICE_SWAP_COMPLETED}
  `('leaves $status untouched even in the mapping case', ({ status }) => {
    expect(getUnitStatusDisplayStatus(status, false, true)).toBe(status);
  });
});

describe('getUnitStatusI18nKey', () => {
  it('returns DEVICE_SWAP_COMPLETED for HSD Retail with no migration', () => {
    expect(getUnitStatusI18nKey(API_STATUS, false, true)).toBe('DEVICE_SWAP_COMPLETED');
  });

  it('returns CB_RETAIL_MIGRATION_COMPLETED when a migration exists', () => {
    expect(getUnitStatusI18nKey(API_STATUS, true, true)).toBe('CB_RETAIL_MIGRATION_COMPLETED');
  });

  it('returns CB_RETAIL_MIGRATION_COMPLETED when not HSD Retail', () => {
    expect(getUnitStatusI18nKey(API_STATUS, false, false)).toBe('CB_RETAIL_MIGRATION_COMPLETED');
  });

  it('returns undefined for a missing status', () => {
    expect(getUnitStatusI18nKey(null, false, true)).toBeUndefined();
    expect(getUnitStatusI18nKey(undefined, false, true)).toBeUndefined();
  });
});

describe('matchesStatusFilter', () => {
  const DEVICE_SWAP = [UnitStatuses.DEVICE_SWAP_COMPLETED];
  const CB_RETAIL = [UnitStatuses.CB_RETAIL_MIGRATION_COMPLETED];

  describe('property 811 -- HSD Retail, no migration', () => {
    it('returns unit 147435 for the Device swap completed filter', () => {
      expect(matchesStatusFilter(API_STATUS, DEVICE_SWAP, false, true)).toBe(true);
    });

    it('does NOT return it for Ready for conversion', () => {
      expect(matchesStatusFilter(API_STATUS, CB_RETAIL, false, true)).toBe(false);
    });

    it('works inside a multi-select', () => {
      expect(
        matchesStatusFilter(
          API_STATUS,
          [UnitStatuses.INSTALL_COMPLETED, UnitStatuses.DEVICE_SWAP_COMPLETED],
          false,
          true,
        ),
      ).toBe(true);
    });
  });

  describe('property with a migration', () => {
    it('matches Ready for conversion', () => {
      expect(matchesStatusFilter(API_STATUS, CB_RETAIL, true, true)).toBe(true);
    });

    it('does not leak into Device swap completed', () => {
      expect(matchesStatusFilter(API_STATUS, DEVICE_SWAP, true, true)).toBe(false);
    });
  });

  it('returns everything when no filter is selected', () => {
    expect(matchesStatusFilter(API_STATUS, [], false, true)).toBe(true);
  });

  it('excludes a unit with no status', () => {
    expect(matchesStatusFilter(null, DEVICE_SWAP, false, true)).toBe(false);
  });

  it('leaves unrelated statuses filtering normally', () => {
    expect(
      matchesStatusFilter(
        UnitStatuses.INSTALL_COMPLETED,
        [UnitStatuses.INSTALL_COMPLETED],
        false,
        true,
      ),
    ).toBe(true);
  });

  it.each`
    hasMigration | isHsdRetail
    ${false}     | ${true}
    ${true}      | ${true}
    ${false}     | ${false}
    ${true}      | ${false}
  `(
    'filtering on the rendered label always matches (mig=$hasMigration hsd=$isHsdRetail)',
    ({ hasMigration, isHsdRetail }) => {
      const displayed = getUnitStatusDisplayStatus(
        API_STATUS as UnitStatuses,
        hasMigration,
        isHsdRetail,
      );
      expect(matchesStatusFilter(API_STATUS, [displayed], hasMigration, isHsdRetail)).toBe(true);
    },
  );
});
