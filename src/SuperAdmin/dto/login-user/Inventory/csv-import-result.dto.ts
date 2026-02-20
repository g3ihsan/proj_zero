//  Represents a validation or import error for a specific CSV row
 export class CsvRowError {
  row: number;

  field?: string;

  message: string;

  value?: any;
}

// Result of CSV import operation
export class CsvImportResultDto {
  totalRows: number;

  validRows: number;

  invalidRows: number;

  imported: number;

  skipped: number;

  errors: CsvRowError[];

  message: string;
}