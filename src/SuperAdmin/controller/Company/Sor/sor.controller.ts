import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import { RolesGuard } from 'src/common/filters/roles.guard';
import type { RequestWithUser } from 'src/jwt/request-with-user.type';
import { CreateSorItemDto } from 'src/SuperAdmin/dto/login-user/Sor/create-sor-item.dto';
import { CreateSorSectionDto } from 'src/SuperAdmin/dto/login-user/Sor/create-sor-section.dto';
import { CreateSorSubsectionDto } from 'src/SuperAdmin/dto/login-user/Sor/create-sor-subsection.dto';
import { CreateSorDto } from 'src/SuperAdmin/dto/login-user/Sor/create-sor.dto';
import { GetSorQueryDto } from 'src/SuperAdmin/dto/login-user/Sor/get-sor-query.dto';
import { UpdateSorDto } from 'src/SuperAdmin/dto/login-user/Sor/update-sor.dto';
import { SorService } from 'src/SuperAdmin/service/Company/Sor/sor.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1, 2, 3)
@Controller('sor')
export class SorController {
  constructor(private readonly sorService: SorService) {}

  @Post()
  create(@Body() dto: CreateSorDto, @Req() req: RequestWithUser) {
    return this.sorService.create(dto, req.user);
  }

  @Get()
  findAll(@Query() query: GetSorQueryDto, @Req() req: RequestWithUser) {
    return this.sorService.findAll(query, req.user);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.sorService.findOne(id, req.user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSorDto,
    @Req() req: RequestWithUser,
  ) {
    return this.sorService.update(id, dto, req.user);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.sorService.remove(id, req.user);
  }

  @Post('sections')
  addSection(@Body() dto: CreateSorSectionDto, @Req() req: RequestWithUser) {
    return this.sorService.addSection(dto, req.user);
  }

  @Post('subsections')
  addSubsection(@Body() dto: CreateSorSubsectionDto, @Req() req: RequestWithUser) {
    return this.sorService.addSubsection(dto, req.user);
  }

  @Post('items')
  addItem(@Body() dto: CreateSorItemDto, @Req() req: RequestWithUser) {
    return this.sorService.addItem(dto, req.user);
  }
}
