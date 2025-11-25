import { Controller, Post, Body } from '@nestjs/common';
import { PasswordresetService } from '../service/passwordreset.service';

@Controller('auth')
export class PasswordresetController {
  constructor(private readonly authService: PasswordresetService) {}

  @Post('forgot-password')
  forgotPassword(@Body('email') email: string) {
    return this.authService.requestPasswordReset(email);
  }

  @Post('reset-password')
  resetPassword(
    @Body('token') token: string,
    @Body('newPassword') newPassword: string,
  ) {
    return this.authService.resetPassword(token, newPassword);
  }
}
