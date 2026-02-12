import { MigrationInterface, QueryRunner } from "typeorm";

export class AddNameToUser1770802517915 implements MigrationInterface {

   name = 'AddNameToUser1770802517915'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Step 1: Check if the 'name' column already exists
        const table = await queryRunner.getTable('user');
        const nameColumn = table?.findColumnByName('name');
        
        if (!nameColumn) {
            // Column doesn't exist, so add it
            await queryRunner.query(`
                ALTER TABLE \`user\` 
                ADD COLUMN \`name\` VARCHAR(255) NULL
            `);
        }

        // Step 2: Update names ONLY for users who don't have a name yet
        // Super Admins (role = 1)
        await queryRunner.query(`
            UPDATE \`user\` 
            SET \`name\` = 'Super Admin' 
            WHERE \`role\` = 1 
            AND (\`name\` IS NULL OR TRIM(\`name\`) = '')
        `);

        // Step 3: Company Admins (role = 2)
        // Only update if name is NULL or empty
        await queryRunner.query(`
            UPDATE \`user\` u
            INNER JOIN \`company\` c ON u.Story_id = c.Story_id
            SET u.name = CONCAT(c.contactFirstName, ' ', c.contactLastName)
            WHERE u.role = 2 
            AND (u.name IS NULL OR TRIM(u.name) = '')
        `);

        // Step 4: Managers (role = 3)
        const companies = await queryRunner.query(`
            SELECT DISTINCT Story_id FROM \`company\`
        `);

        for (const company of companies) {
            const tableName = `${company.Story_id}_managers`;
            const tableExists = await queryRunner.hasTable(tableName);
            
            if (tableExists) {
                // Only update if name is NULL or empty
                await queryRunner.query(`
                    UPDATE \`user\` u
                    INNER JOIN \`${tableName}\` m ON u.Story_id = m.Story_id
                    SET u.name = CONCAT(m.first_name, ' ', m.last_name)
                    WHERE u.role = 3 
                    AND u.Comp_Story_id = '${company.Story_id}'
                    AND (u.name IS NULL OR TRIM(u.name) = '')
                `);
            }
        }

        // Step 5: Supervisors (role = 4)
        for (const company of companies) {
            const tableName = `${company.Story_id}_supervisors`;
            const tableExists = await queryRunner.hasTable(tableName);
            
            if (tableExists) {
                // Only update if name is NULL or empty
                await queryRunner.query(`
                    UPDATE \`user\` u
                    INNER JOIN \`${tableName}\` s ON u.Story_id = s.Story_id
                    SET u.name = CONCAT(s.first_name, ' ', s.last_name)
                    WHERE u.role = 4 
                    AND u.Comp_Story_id = '${company.Story_id}'
                    AND (u.name IS NULL OR TRIM(u.name) = '')
                `);
            }
        }

        // Step 6: Fallback for remaining NULL/empty names
        await queryRunner.query(`
            UPDATE \`user\` 
            SET \`name\` = 'Unknown User' 
            WHERE \`name\` IS NULL OR TRIM(\`name\`) = ''
        `);

        // Step 7: Make the name column NOT NULL (if it isn't already)
        if (!nameColumn || nameColumn.isNullable) {
            await queryRunner.query(`
                ALTER TABLE \`user\` 
                MODIFY COLUMN \`name\` VARCHAR(255) NOT NULL
            `);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Check if column exists before trying to drop it
        const table = await queryRunner.getTable('user');
        const nameColumn = table?.findColumnByName('name');
        
        if (nameColumn) {
            await queryRunner.query(`
                ALTER TABLE \`user\` 
                DROP COLUMN \`name\`
            `);
        }
    }

}
