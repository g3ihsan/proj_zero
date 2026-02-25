import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { RolesGuard } from 'src/common/filters/roles.guard';
import type { RequestWithUser } from 'src/jwt/request-with-user.type';
import { CreateSorTemplateRowItemDto } from 'src/SuperAdmin/dto/login-user/SorTemplate/create-sor-template-row-item.dto';
import { CreateSorTemplateSectionRowDto } from 'src/SuperAdmin/dto/login-user/SorTemplate/create-sor-template-section-row.dto';
import { CreateSorTemplateSectionDto } from 'src/SuperAdmin/dto/login-user/SorTemplate/create-sor-template-section.dto';
import { CreateSorTemplateDto } from 'src/SuperAdmin/dto/login-user/SorTemplate/create-sor-template.dto';
import { UpdateSorTemplateDto } from 'src/SuperAdmin/dto/login-user/SorTemplate/update-sor-template.dto';
import { SorTemplateService } from 'src/SuperAdmin/service/Company/SorTemplate/sor-template.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1, 2, 3)
@Controller('sor-templates')
export class SorTemplateController {
  constructor(private readonly sorTemplateService: SorTemplateService) {}

  @Post()
  create(@Body() dto: CreateSorTemplateDto, @Req() req: RequestWithUser) {
    return this.sorTemplateService.create(dto, req.user);
  }

  @Get()
  findAll(@Req() req: RequestWithUser) {
    return this.sorTemplateService.findAll(req.user);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.sorTemplateService.findOne(id, req.user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSorTemplateDto,
    @Req() req: RequestWithUser,
  ) {
    return this.sorTemplateService.update(id, dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.sorTemplateService.remove(id, req.user);
  }

  @Post('sections')
  addSection(@Body() dto: CreateSorTemplateSectionDto, @Req() req: RequestWithUser) {
    return this.sorTemplateService.addSection(dto, req.user);
  }

  @Post('rows')
  addRow(@Body() dto: CreateSorTemplateSectionRowDto, @Req() req: RequestWithUser) {
    return this.sorTemplateService.addRow(dto, req.user);
  }

  @Post('row-items')
  addRowItem(@Body() dto: CreateSorTemplateRowItemDto, @Req() req: RequestWithUser) {
    return this.sorTemplateService.addRowItem(dto, req.user);
  }
}
