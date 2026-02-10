import { Module } from '@nestjs/common';
import { PasswordresetController } from '../controller/passwordreset.controller';
import { PasswordresetService } from '../service/passwordreset.service';
import { User } from '../entity/user.entity';
import { PasswordResetToken } from '../entity/password-reset-token.entity';
import { SendGridService } from 'src/sendgrid/sendgrid.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MailgunService } from 'src/mailgun/mailgun.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, PasswordResetToken]),
  ],
  controllers: [PasswordresetController],
  providers: [PasswordresetService, MailgunService],
  exports: [MailgunService],
})
export class PasswordresetModule {}
