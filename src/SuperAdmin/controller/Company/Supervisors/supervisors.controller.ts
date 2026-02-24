import {
  Controller,
  UseGuards,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  ParseIntPipe,
} from '@nestjs/common';
import { SupervisorsService } from '../../../service/Company/Supervisors/supervisors.service';
import { CreateSupervisorsDto } from '../../../dto/login-user/CreateSupervisorsDto.dto';
import { UpdateSupervisorsDto } from '../../../dto/login-user/UpdateSupervisorsDto.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import type { RequestWithUser } from 'src/jwt/request-with-user.type';

@Controller('supervisors')
export class SupervisorsController {
  constructor(private readonly supervisorsService: SupervisorsService) {}

  @UseGuards(JwtAuthGuard)
  @Post('create')
  create(@Body() dto: CreateSupervisorsDto, @Req() req: RequestWithUser) {
    return this.supervisorsService.create(dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('all')
  findAll(@Req() req: RequestWithUser) {
    return this.supervisorsService.findAll(req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('get/:id')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.supervisorsService.findOne(id, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('update/:id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSupervisorsDto,
    @Req() req: RequestWithUser,
  ) {
    return this.supervisorsService.updateById(id, dto, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('delete/:id')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.supervisorsService.removeById(id, req.user);
  }

  @UseGuards(JwtAuthGuard)
  @Post('status/:id')
  activateDeactivate(@Param('id', ParseIntPipe) id: number, @Req() req: RequestWithUser) {
    return this.supervisorsService.companyActivateDeactivate(id, req.user);
  }
}