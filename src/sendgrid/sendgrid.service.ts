import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sgMail from '@sendgrid/mail';

@Injectable()
export class SendGridService {
  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('SENDGRID_API_KEY');

    if (!apiKey) {
      throw new Error('SENDGRID_API_KEY is not configured.');
    }

    sgMail.setApiKey(apiKey);
  }

  async sendEmail(to: string, subject: string, html: string) {
    const fromEmail = this.configService.get<string>('SENDGRID_FROM_EMAIL');

    if (!fromEmail) {
      throw new Error('SENDGRID_FROM_EMAIL is not configured.');
    }

    const msg = {
      to,
      from: fromEmail,
      subject,
      html,
    };

    return sgMail.send(msg);
  }
}
