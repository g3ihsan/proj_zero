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
import { RolesGuard } from 'src/common/filters/roles.guard';
import { Roles } from 'src/common/decorators/roles.decorator';
import type { RequestWithUser } from 'src/jwt/request-with-user.type';
import { CategoryService } from 'src/SuperAdmin/service/Company/Category/category.service';
import { CreateCategoryDto } from 'src/SuperAdmin/dto/login-user/Category/create-category.dto';
import { UpdateCategoryDto } from 'src/SuperAdmin/dto/login-user/Category/update-category.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1, 2)
@Controller('category')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  // ── CREATE ──────────────────────────────────────────────────────────────────
  @Post()
  create(@Body() dto: CreateCategoryDto, @Req() req: RequestWithUser) {
    return this.categoryService.create(dto, req.user);
  }

  // ── LIST ALL ───────────────────────────────────────────────
  @Get()
  findAll(@Req() req: RequestWithUser) {
    return this.categoryService.findAll(req.user);
  }

  // ── GET ONE ──────────────────────────────────────────────────────────────────
  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestWithUser,
  ) {
    return this.categoryService.findOne(id, req.user);
  }

  // ── UPDATE ──────────────────────────────────────────────────────────────────
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
    @Req() req: RequestWithUser,
  ) {
    return this.categoryService.update(id, dto, req.user);
  }

  // ── DELETE ──────────────────────────────────────────────────────────────────
  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: RequestWithUser,
  ) {
    return this.categoryService.remove(id, req.user);
  }
}