import { MigrationInterface, QueryRunner } from "typeorm";

export class UnifyCompanyTables1771234764776 implements MigrationInterface {

     public async up(queryRunner: QueryRunner): Promise<void> {
    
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
    
    const categoryTableExists = await queryRunner.query(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'inventory_category';
    `);

    if (categoryTableExists.length > 0) {
      const categoryColumnInfo = await queryRunner.query(`
        SHOW COLUMNS FROM \`inventory_category\` LIKE 'comp_story_id';
      `);

      if (categoryColumnInfo.length === 0) {
        await queryRunner.query(`
          ALTER TABLE \`inventory_category\` 
          ADD COLUMN \`comp_story_id\` VARCHAR(50) NOT NULL AFTER \`name\`;
        `);
        
        await queryRunner.query(`
          ALTER TABLE \`inventory_category\`
          ADD INDEX \`idx_category_comp_story_id\` (\`comp_story_id\`);
        `);

        await queryRunner.query(`
          ALTER TABLE \`inventory_category\`
          ADD UNIQUE KEY \`uq_category_comp_name\` (\`comp_story_id\`, \`name\`);
        `);
      }
    } else {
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
    
    const inventoryColumnInfo = await queryRunner.query(`
      SHOW COLUMNS FROM \`inventory_item\` LIKE 'comp_story_id';
    `);

    if (inventoryColumnInfo.length === 0) {
      await queryRunner.query(`
        ALTER TABLE \`inventory_item\` 
        ADD COLUMN \`comp_story_id\` VARCHAR(50) NOT NULL AFTER \`is_mobile_preload\`;
      `);
      
      await queryRunner.query(`
        ALTER TABLE \`inventory_item\`
        ADD INDEX \`idx_inventory_comp_story_id\` (\`comp_story_id\`);
      `);

      try {
        await queryRunner.query(`
          ALTER TABLE \`inventory_item\`
          DROP INDEX IF EXISTS \`IDX_inventory_item_part_number\`;
        `);
      } catch (error) {
        // Ignore if doesn't exist
      }

      try {
        await queryRunner.query(`
          ALTER TABLE \`inventory_item\`
          DROP INDEX IF EXISTS \`part_number\`;
        `);
      } catch (error) {
        // Ignore if doesn't exist
      }

      await queryRunner.query(`
        ALTER TABLE \`inventory_item\`
        ADD UNIQUE KEY \`uq_inventory_comp_part\` (\`comp_story_id\`, \`part_number\`);
      `);
    }
    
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
    await queryRunner.query(`DROP TABLE IF EXISTS \`managers\`;`);
    await queryRunner.query(`DROP TABLE IF EXISTS \`supervisors\`;`);
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_logs\`;`);
    await queryRunner.query(`DROP TABLE IF EXISTS \`inventory_deleted\`;`);
    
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
      
      await queryRunner.query(`
        ALTER TABLE \`inventory_item\`
        ADD UNIQUE KEY \`part_number\` (\`part_number\`);
      `);
    }
  }

}
