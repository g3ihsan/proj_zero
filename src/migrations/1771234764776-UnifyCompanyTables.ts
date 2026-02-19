import { MigrationInterface, QueryRunner } from "typeorm";

export class UnifyCompanyTables1771234764776 implements MigrationInterface {

     public async up(queryRunner: QueryRunner): Promise<void> {
    // ============================================================================
    // 1. CREATE UNIFIED MANAGERS TABLE
    // ============================================================================
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`managers\` (
        \`id\` INT NOT NULL AUTO_INCREMENT,
        \`Story_id\` VARCHAR(50) NOT NULL,
        \`first_name\` VARCHAR(255) NOT NULL,
        \`last_name\` VARCHAR(255) NOT NULL,
        \`email\` VARCHAR(255) NOT NULL,
        \`phone\` VARCHAR(50) NULL,
        \`comp_story_id\` VARCHAR(50) NOT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_manager_story_id\` (\`Story_id\`),
        INDEX \`idx_manager_comp_story_id\` (\`comp_story_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // ============================================================================
    // 2. CREATE UNIFIED SUPERVISORS TABLE
    // ============================================================================
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`supervisors\` (
        \`id\` INT NOT NULL AUTO_INCREMENT,
        \`Story_id\` VARCHAR(50) NOT NULL,
        \`first_name\` VARCHAR(255) NOT NULL,
        \`last_name\` VARCHAR(255) NOT NULL,
        \`email\` VARCHAR(255) NOT NULL,
        \`phone\` VARCHAR(50) NULL,
        \`comp_story_id\` VARCHAR(50) NOT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_supervisor_story_id\` (\`Story_id\`),
        INDEX \`idx_supervisor_comp_story_id\` (\`comp_story_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // ============================================================================
    // 3. ADD COMP_STORY_ID TO EXISTING INVENTORY_CATEGORY TABLE
    // ============================================================================
    
    const categoryTableExists = await queryRunner.query(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'inventory_category';
    `);

    if (categoryTableExists.length > 0) {
      // Table exists, check if comp_story_id column exists
      const categoryColumnInfo = await queryRunner.query(`
        SHOW COLUMNS FROM \`inventory_category\` LIKE 'comp_story_id';
      `);

      if (categoryColumnInfo.length === 0) {
        // Add comp_story_id column
        await queryRunner.query(`
          ALTER TABLE \`inventory_category\` 
          ADD COLUMN \`comp_story_id\` VARCHAR(50) NOT NULL AFTER \`name\`;
        `);
        
        // Add index for comp_story_id
        await queryRunner.query(`
          ALTER TABLE \`inventory_category\`
          ADD INDEX \`idx_category_comp_story_id\` (\`comp_story_id\`);
        `);

        // Add compound unique constraint (comp_story_id, name)
        // Category names must be unique per company
        await queryRunner.query(`
          ALTER TABLE \`inventory_category\`
          ADD UNIQUE KEY \`uq_category_comp_name\` (\`comp_story_id\`, \`name\`);
        `);
      }
    } else {
      // Table doesn't exist, create it
      await queryRunner.query(`
        CREATE TABLE \`inventory_category\` (
          \`id\` INT NOT NULL AUTO_INCREMENT,
          \`name\` VARCHAR(100) NOT NULL,
          \`comp_story_id\` VARCHAR(50) NOT NULL,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (\`id\`),
          UNIQUE KEY \`uq_category_comp_name\` (\`comp_story_id\`, \`name\`),
          INDEX \`idx_category_comp_story_id\` (\`comp_story_id\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
      `);
    }

    // ============================================================================
    // 4. ADD COMP_STORY_ID TO EXISTING INVENTORY_ITEM TABLE
    // ============================================================================
    
    const inventoryColumnInfo = await queryRunner.query(`
      SHOW COLUMNS FROM \`inventory_item\` LIKE 'comp_story_id';
    `);

    if (inventoryColumnInfo.length === 0) {
      // Column doesn't exist, add it
      await queryRunner.query(`
        ALTER TABLE \`inventory_item\` 
        ADD COLUMN \`comp_story_id\` VARCHAR(50) NOT NULL AFTER \`is_mobile_preload\`;
      `);
      
      // Add index for comp_story_id
      await queryRunner.query(`
        ALTER TABLE \`inventory_item\`
        ADD INDEX \`idx_inventory_comp_story_id\` (\`comp_story_id\`);
      `);

      // Drop old unique constraint on part_number (if exists)
      try {
        await queryRunner.query(`
          ALTER TABLE \`inventory_item\`
          DROP INDEX \`IDX_inventory_item_part_number\`;
        `);
      } catch (error) {
        // Ignore if doesn't exist
      }

      try {
        await queryRunner.query(`
          ALTER TABLE \`inventory_item\`
          DROP INDEX \`part_number\`;
        `);
      } catch (error) {
        // Ignore if doesn't exist
      }

      // Add new compound unique constraint (comp_story_id + part_number)
      // Part numbers must be unique per company, not globally
      await queryRunner.query(`
        ALTER TABLE \`inventory_item\`
        ADD UNIQUE KEY \`uq_inventory_comp_part\` (\`comp_story_id\`, \`part_number\`);
      `);
    }

    // ============================================================================
    // 5. CREATE UNIFIED INVENTORY_LOGS TABLE (for audit trail)
    // ============================================================================
    
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`inventory_logs\` (
        \`id\` INT NOT NULL AUTO_INCREMENT,
        \`part_number\` VARCHAR(50) NOT NULL,
        \`comp_story_id\` VARCHAR(50) NOT NULL,
        \`action\` VARCHAR(20) NOT NULL,
        \`changed_by\` VARCHAR(50) NOT NULL,
        \`changes\` TEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        INDEX \`idx_log_comp_story_id\` (\`comp_story_id\`),
        INDEX \`idx_log_part_number\` (\`part_number\`),
        INDEX \`idx_log_action\` (\`action\`),
        INDEX \`idx_log_created_at\` (\`created_at\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // ============================================================================
    // 6. CREATE UNIFIED INVENTORY_DELETED TABLE (for soft deletes/archives)
    // ============================================================================
    
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS \`inventory_deleted\` (
        \`id\` INT NOT NULL AUTO_INCREMENT,
        \`part_number\` VARCHAR(50) NOT NULL,
        \`comp_story_id\` VARCHAR(50) NOT NULL,
        \`category\` VARCHAR(100) NOT NULL,
        \`description\` VARCHAR(255) NOT NULL,
        \`unit\` VARCHAR(50) NOT NULL,
        \`price\` DECIMAL(10,2) NOT NULL,
        \`is_mobile_preload\` BOOLEAN DEFAULT FALSE,
        \`created_at\` TIMESTAMP NULL,
        \`updated_at\` TIMESTAMP NULL,
        \`deleted_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`deleted_by\` VARCHAR(50) NOT NULL,
        \`deleted_year\` INT NOT NULL,
        PRIMARY KEY (\`id\`),
        INDEX \`idx_deleted_comp_story_id\` (\`comp_story_id\`),
        INDEX \`idx_deleted_part_number\` (\`part_number\`),
        INDEX \`idx_deleted_at\` (\`deleted_at\`),
        INDEX \`idx_deleted_by\` (\`deleted_by\`),
        INDEX \`idx_deleted_year\` (\`deleted_year\`),
        INDEX \`idx_deleted_comp_year\` (\`comp_story_id\`, \`deleted_year\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    console.log('✓ Unified tables created successfully!');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop the unified tables
    await queryRunner.query(`DROP TABLE IF EXISTS \`managers\`;`);
    await queryRunner.query(`DROP TABLE IF EXISTS \`supervisors\`;`);
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_logs\`;`);
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_deleted\`;`);
    
    // Remove comp_story_id from inventory_category
    const categoryColumnInfo = await queryRunner.query(`
      SHOW COLUMNS FROM \`inventory_category\` LIKE 'comp_story_id';
    `);

    if (categoryColumnInfo.length > 0) {
      try {
        await queryRunner.query(`
          ALTER TABLE \`inventory_category\`
          DROP INDEX \`uq_category_comp_name\`;
        `);
      } catch (error) {
        // Ignore if doesn't exist
      }
      
      try {
        await queryRunner.query(`
          ALTER TABLE \`inventory_category\`
          DROP INDEX \`idx_category_comp_story_id\`;
        `);
      } catch (error) {
        // Ignore if doesn't exist
      }
      
      await queryRunner.query(`
        ALTER TABLE \`inventory_category\`
        DROP COLUMN \`comp_story_id\`;
      `);
    }
    
    // Remove comp_story_id from inventory_item
    const inventoryColumnInfo = await queryRunner.query(`
      SHOW COLUMNS FROM \`inventory_item\` LIKE 'comp_story_id';
    `);

    if (inventoryColumnInfo.length > 0) {
      try {
        await queryRunner.query(`
          ALTER TABLE \`inventory_item\`
          DROP INDEX \`uq_inventory_comp_part\`;
        `);
      } catch (error) {
        // Ignore if doesn't exist
      }
      
      try {
        await queryRunner.query(`
          ALTER TABLE \`inventory_item\`
          DROP INDEX \`idx_inventory_comp_story_id\`;
        `);
      } catch (error) {
        // Ignore if doesn't exist
      }
      
      await queryRunner.query(`
        ALTER TABLE \`inventory_item\`
        DROP COLUMN \`comp_story_id\`;
      `);
      
      // Restore old unique constraint
      await queryRunner.query(`
        ALTER TABLE \`inventory_item\`
        ADD UNIQUE KEY \`part_number\` (\`part_number\`);
      `);
    }

    console.log('✓ Migration reverted successfully!');
  }

}
