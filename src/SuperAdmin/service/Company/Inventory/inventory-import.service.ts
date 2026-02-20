import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { parse } from 'csv-parse/sync';
import {
  CsvImportResultDto,
  CsvRowError,
} from 'src/SuperAdmin/dto/login-user/Inventory/csv-import-result.dto';
import { JwtUser } from 'src/jwt/jwt-user.type';
import { CategoryService } from 'src/SuperAdmin/service/Company/Category/category.service';
import { InventoryItem } from '../../../entity/inventory-item.entity';
import { InventoryLog } from '../../../entity/inventory-log.entity';
import { InventoryDeleted } from '../../../entity/inventory-deleted.entity';

// ─── Shared row shape (used in validate response & import request) ────────────
export interface ValidatedRow {
  rowNumber: number;
  part_number: string;
  category: string;
  description: string;
  unit: string;
  price: number;
}

// ─── Validate-only response ───────────────────────────────────────────────────
export interface CsvValidateResultDto {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: CsvRowError[];
  rowsToImport: ValidatedRow[];
  message: string;
}

@Injectable()
export class InventoryImportService {
  private readonly logger = new Logger(InventoryImportService.name);

  constructor(
    @InjectRepository(InventoryItem)
    private readonly inventoryRepo: Repository<InventoryItem>,

    @InjectRepository(InventoryLog)
    private readonly logRepo: Repository<InventoryLog>,

    @InjectRepository(InventoryDeleted)
    private readonly deletedRepo: Repository<InventoryDeleted>,

    private readonly categoryService: CategoryService,
  ) {}

  // ═══════════════════════════════════════════════════════════════════════════
  // VALIDATE CSV (no DB writes)
  // ═══════════════════════════════════════════════════════════════════════════

  async validateCsv(
    csvBuffer: Buffer,
    jwtUser: JwtUser,
  ): Promise<CsvValidateResultDto> {
    const companyId = this.getCompanyId(jwtUser);

    // Parse ──────────────────────────────────────────────────────────────────
    let records: any[];
    try {
      records = parse(csvBuffer, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true,
        relax_column_count: true,
      });
    } catch (error) {
      return {
        totalRows: 0,
        validRows: 0,
        invalidRows: 0,
        errors: [{ row: 0, message: `CSV parsing failed: ${error.message}` }],
        rowsToImport: [],
        message: 'Invalid CSV file format',
      };
    }

    if (records.length === 0) {
      return {
        totalRows: 0,
        validRows: 0,
        invalidRows: 0,
        errors: [{ row: 0, message: 'CSV file is empty or contains only headers' }],
        rowsToImport: [],
        message: 'No data to import',
      };
    }

    // Validation dependencies ─────────────────────────────────────────────────
    const allCategories = await this.categoryService.findAll(jwtUser);
    const validCategories = (allCategories.data as { name: string }[]).map(
      (c) => c.name.toLowerCase(),
    );

    const existingPartNumbers = await this.getAllExistingPartNumbers(companyId);
    const existingPartNumbersSet = new Set(
      existingPartNumbers.map((pn) => pn.toLowerCase()),
    );

    // Validate rows ───────────────────────────────────────────────────────────
    const errors: CsvRowError[] = [];
    const rowsToImport: ValidatedRow[] = [];
    const csvPartNumbers = new Set<string>();

    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      const rowNumber = i + 2; // row 1 = header
      const rowErrors: CsvRowError[] = [];

      const part_number = (
        record['Part Number'] ||
        record['part_number'] ||
        record['PartNumber'] ||
        ''
      ).trim();

      const category = (record['Category'] || record['category'] || '').trim();
      const description = (record['Description'] || record['description'] || '').trim();
      const unit = (record['Unit'] || record['unit'] || '').trim();
      const price = (record['Price'] || record['price'] || '').toString().trim();

      // Part number
      if (!part_number) {
        rowErrors.push({ row: rowNumber, field: 'part_number', message: 'Part number is required', value: part_number });
      } else {
        if (existingPartNumbersSet.has(part_number.toLowerCase())) {
          rowErrors.push({ row: rowNumber, field: 'part_number', message: 'Part number already exists', value: part_number });
        }
        if (csvPartNumbers.has(part_number.toLowerCase())) {
          rowErrors.push({ row: rowNumber, field: 'part_number', message: 'Duplicate part number in CSV file', value: part_number });
        } else {
          csvPartNumbers.add(part_number.toLowerCase());
        }
        if (part_number.length > 50) {
          rowErrors.push({ row: rowNumber, field: 'part_number', message: 'Part number cannot exceed 50 characters', value: part_number });
        }
      }

      // Category
      if (!category) {
        rowErrors.push({ row: rowNumber, field: 'category', message: 'Category is required', value: category });
      } else if (!validCategories.includes(category.toLowerCase())) {
        rowErrors.push({ row: rowNumber, field: 'category', message: 'Category does not exist.', value: category });
      } else if (category.length > 100) {
        rowErrors.push({ row: rowNumber, field: 'category', message: 'Category cannot exceed 100 characters', value: category });
      }

      // Description
      if (!description) {
        rowErrors.push({ row: rowNumber, field: 'description', message: 'Description is required', value: description });
      } else if (description.length > 255) {
        rowErrors.push({ row: rowNumber, field: 'description', message: 'Description cannot exceed 255 characters', value: description });
      }

      // Unit
      if (!unit) {
        rowErrors.push({ row: rowNumber, field: 'unit', message: 'Unit is required', value: unit });
      } else if (unit.length > 50) {
        rowErrors.push({ row: rowNumber, field: 'unit', message: 'Unit cannot exceed 50 characters', value: unit });
      }

      // Price
      if (!price) {
        rowErrors.push({ row: rowNumber, field: 'price', message: 'Price is required', value: price });
      } else {
        const priceNum = Number(price);
        if (isNaN(priceNum)) {
          rowErrors.push({ row: rowNumber, field: 'price', message: 'Price must be numeric', value: price });
        } else if (priceNum < 0) {
          rowErrors.push({ row: rowNumber, field: 'price', message: 'Price must be a positive number', value: price });
        } else {
          if (price.includes('.') && price.split('.')[1]?.length > 2) {
            rowErrors.push({ row: rowNumber, field: 'price', message: 'Price can have maximum 2 decimal places', value: price });
          }
          if (priceNum > 99999999.99) {
            rowErrors.push({ row: rowNumber, field: 'price', message: 'Price exceeds maximum allowed value (99999999.99)', value: price });
          }
        }
      }

      if (rowErrors.length > 0) {
        errors.push(...rowErrors);
      } else {
        rowsToImport.push({ rowNumber, part_number, category, description, unit, price: Number(price) });
      }
    }

    const invalidRows = records.length - rowsToImport.length;
    let message: string;
    if (rowsToImport.length === 0) {
      message = `All ${records.length} rows have errors. No data is ready to import.`;
    } else if (invalidRows === 0) {
      message = `All ${records.length} rows are valid and ready to import.`;
    } else {
      message = `${rowsToImport.length} out of ${records.length} records are valid. ${invalidRows} rows have errors.`;
    }

    return {
      totalRows: records.length,
      validRows: rowsToImport.length,
      invalidRows,
      errors,
      rowsToImport,
      message,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // IMPORT PRE-VALIDATED ROWS (DB writes only)
  // ═══════════════════════════════════════════════════════════════════════════

  async importValidatedRows(
    rows: ValidatedRow[],
    jwtUser: JwtUser,
  ): Promise<CsvImportResultDto> {
    const companyId = this.getCompanyId(jwtUser);
    const errors: CsvRowError[] = [];
    let importedCount = 0;

    this.logger.log(`Starting import of ${rows.length} pre-validated rows`);

    for (const row of rows) {
      try {
        const item = this.inventoryRepo.create({
          part_number: row.part_number,
          category: row.category,
          description: row.description,
          unit: row.unit,
          price: row.price,
          is_mobile_preload: false,
          comp_story_id: companyId,
        });
        await this.inventoryRepo.save(item);

        const log = this.logRepo.create({
          part_number: row.part_number,
          comp_story_id: companyId,
          action: 'CREATE',
          changed_by: jwtUser.story_id,
          changes: JSON.stringify({ source: 'CSV_IMPORT', data: row }),
        });
        await this.logRepo.save(log);

        importedCount++;
      } catch (error) {
        this.logger.error(
          `Failed to import row ${row.rowNumber} (${row.part_number}): ${error.message}`,
        );
        errors.push({
          row: row.rowNumber,
          field: 'database',
          message: `Import failed: ${error.message}`,
          value: row.part_number,
        });
      }
    }

    this.logger.log(`Import completed: ${importedCount} imported, ${errors.length} failed`);

    let message: string;
    if (importedCount === 0) {
      message = 'No items were imported due to database errors.';
    } else if (errors.length === 0) {
      message = `Successfully imported all ${importedCount} items.`;
    } else {
      message = `${importedCount} items imported. ${errors.length} failed due to database errors.`;
    }

    return {
      totalRows: rows.length,
      validRows: rows.length,
      invalidRows: 0,
      imported: importedCount,
      skipped: errors.length,
      errors,
      message,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════════════════════════

  private getCompanyId(jwtUser: JwtUser): string {
    const companyId =
      jwtUser.role === 2 ? jwtUser.story_id : jwtUser.Comp_Story_id;
    if (!companyId) {
      throw new ForbiddenException(
        'Cannot resolve company for this user. User may not be associated with a company.',
      );
    }
    return companyId;
  }

  private async getAllExistingPartNumbers(companyId: string): Promise<string[]> {
    const partNumbers: string[] = [];

    const activeItems = await this.inventoryRepo.find({
      where: { comp_story_id: companyId },
      select: ['part_number'],
    });
    partNumbers.push(...activeItems.map((item) => item.part_number));

    const currentYear = new Date().getFullYear();
    for (let year = 2020; year <= currentYear; year++) {
      const deletedItems = await this.deletedRepo.find({
        where: { comp_story_id: companyId, deleted_year: year },
        select: ['part_number'],
      });
      partNumbers.push(...deletedItems.map((item) => item.part_number));
    }

    return partNumbers;
  }
}