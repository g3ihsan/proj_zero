import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { HttpExceptionFilter } from './filters/http-exception.filter';

/**
 * CommonModule — @Global() so it is available everywhere without re-importing.
 *
 * What it provides:
 *  - HttpExceptionFilter   → global error formatting
 *  - RolesGuard            → available via DI when needed
 *
 * Register once in AppModule:
 *   imports: [CommonModule, ...]
 */
@Global()
@Module({
  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
  ],
  exports: [],
})
export class CommonModule {}