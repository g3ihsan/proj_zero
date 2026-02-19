import { MigrationInterface, QueryRunner } from "typeorm";

export class RemoveInventoryIdSystemCorrected1770974281603 implements MigrationInterface {

  name = 'RemoveInventoryIdSystemCorrected1770974281603';

  public async up(queryRunner: QueryRunner): Promise<void> {

    // ─────────────────────────────────────────────
    // PART 1: Global inventory_item table
    // ─────────────────────────────────────────────

    const [globalTableExists] = await queryRunner.query(`
      SELECT COUNT(*) as count 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name = 'inventory_item'
    `);

    if (globalTableExists.count > 0) {
      const [globalHasInventoryId] = await queryRunner.query(`
        SELECT COUNT(*) as count 
        FROM information_schema.columns 
        WHERE table_schema = DATABASE() 
        AND table_name = 'inventory_item' 
        AND column_name = 'inventory_id'
      `);

      if (globalHasInventoryId.count > 0) {
        await queryRunner.query(`
          ALTER TABLE \`inventory_item\` DROP COLUMN inventory_id
        `);
      }

      const [hasUniqueConstraint] = await queryRunner.query(`
        SELECT COUNT(*) as count 
        FROM information_schema.statistics 
        WHERE table_schema = DATABASE() 
        AND table_name = 'inventory_item' 
        AND column_name = 'part_number'
        AND non_unique = 0
      `);

      if (hasUniqueConstraint.count === 0) {
        await queryRunner.query(`
          ALTER TABLE \`inventory_item\` 
          ADD UNIQUE KEY idx_part_number (part_number)
        `);
      }
    }

    const [globalSeqExists] = await queryRunner.query(`
      SELECT COUNT(*) as count 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name = 'inventory_id_seq'
    `);

    if (globalSeqExists.count > 0) {
      await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_id_seq\``);
    }

    // ─────────────────────────────────────────────
    // PART 2: {company}_inventory tables
    // ─────────────────────────────────────────────

    const companyTables = await queryRunner.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name LIKE '%_inventory'
      AND table_name NOT LIKE '%_inventory_logs'
      AND table_name NOT LIKE '%_inventory_categories'
      AND table_name NOT LIKE '%_inventory_id_seq'
      AND table_name NOT LIKE '%_deleted_%'
    `);

    for (const { table_name } of companyTables) {

      const [inventoryIdExists] = await queryRunner.query(`
        SELECT COUNT(*) as count 
        FROM information_schema.columns 
        WHERE table_schema = DATABASE() 
        AND table_name = '${table_name}' 
        AND column_name = 'inventory_id'
      `);

      if (inventoryIdExists.count > 0) {
        await queryRunner.query(`
          ALTER TABLE \`${table_name}\` DROP COLUMN inventory_id
        `);
      }

      const [hasUniqueConstraint] = await queryRunner.query(`
        SELECT COUNT(*) as count 
        FROM information_schema.statistics 
        WHERE table_schema = DATABASE() 
        AND table_name = '${table_name}' 
        AND column_name = 'part_number'
        AND non_unique = 0
      `);

      if (hasUniqueConstraint.count === 0) {
        await queryRunner.query(`
          ALTER TABLE \`${table_name}\` 
          ADD UNIQUE KEY idx_part_number (part_number)
        `);
      }
    }

    // ─────────────────────────────────────────────
    // Drop {company}_inventory_id_seq tables
    // ─────────────────────────────────────────────

    const seqTables = await queryRunner.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name LIKE '%_inventory_id_seq'
    `);

    for (const { table_name } of seqTables) {
      await queryRunner.query(`DROP TABLE IF EXISTS \`${table_name}\``);
    }

    // ─────────────────────────────────────────────
    // PART 3: {company}_inventory_logs tables
    // ─────────────────────────────────────────────

    const logTables = await queryRunner.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name LIKE '%_inventory_logs'
    `);

    for (const { table_name } of logTables) {

      const [hasInventoryId] = await queryRunner.query(`
        SELECT COUNT(*) as count 
        FROM information_schema.columns 
        WHERE table_schema = DATABASE() 
        AND table_name = '${table_name}' 
        AND column_name = 'inventory_id'
      `);

      if (hasInventoryId.count > 0) {
        await queryRunner.query(`
          ALTER TABLE \`${table_name}\` DROP COLUMN inventory_id
        `);
      }
    }

    // ─────────────────────────────────────────────
    // PART 4: Drop unused global table
    // ─────────────────────────────────────────────

    const [itemLogsExists] = await queryRunner.query(`
      SELECT COUNT(*) as count 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name = 'inventory_item_logs'
    `);

    if (itemLogsExists.count > 0) {
      await queryRunner.query(`DROP TABLE IF EXISTS inventory_item_logs`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {

    const [globalTableExists] = await queryRunner.query(`
      SELECT COUNT(*) as count 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name = 'inventory_item'
    `);

    if (globalTableExists.count > 0) {
      const [hasInventoryId] = await queryRunner.query(`
        SELECT COUNT(*) as count 
        FROM information_schema.columns 
        WHERE table_schema = DATABASE() 
        AND table_name = 'inventory_item' 
        AND column_name = 'inventory_id'
      `);

      if (hasInventoryId.count === 0) {
        await queryRunner.query(`
          ALTER TABLE \`inventory_item\` 
          ADD COLUMN inventory_id VARCHAR(50) UNIQUE AFTER id
        `);
      }
    }

    const companyTables = await queryRunner.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name LIKE '%_inventory'
      AND table_name NOT LIKE '%_inventory_logs'
      AND table_name NOT LIKE '%_inventory_categories'
      AND table_name NOT LIKE '%_deleted_%'
    `);

    for (const { table_name } of companyTables) {

      const [hasInventoryId] = await queryRunner.query(`
        SELECT COUNT(*) as count 
        FROM information_schema.columns 
        WHERE table_schema = DATABASE() 
        AND table_name = '${table_name}' 
        AND column_name = 'inventory_id'
      `);

      if (hasInventoryId.count === 0) {
        await queryRunner.query(`
          ALTER TABLE \`${table_name}\` 
          ADD COLUMN inventory_id VARCHAR(50) UNIQUE AFTER id
        `);
      }
    }

    const logTables = await queryRunner.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = DATABASE() 
      AND table_name LIKE '%_inventory_logs'
    `);

    for (const { table_name } of logTables) {

      const [hasInventoryId] = await queryRunner.query(`
        SELECT COUNT(*) as count 
        FROM information_schema.columns 
        WHERE table_schema = DATABASE() 
        AND table_name = '${table_name}' 
        AND column_name = 'inventory_id'
      `);

      if (hasInventoryId.count === 0) {
        await queryRunner.query(`
          ALTER TABLE \`${table_name}\` 
          ADD COLUMN inventory_id VARCHAR(50) AFTER part_number
        `);
      }
    }
  }
}
