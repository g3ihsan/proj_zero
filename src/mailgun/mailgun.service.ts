import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { Transporter } from 'nodemailer';

@Injectable()
export class MailgunService {
  private transporter: Transporter;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('MAIL_HOST');
    const port = this.configService.get<number>('MAIL_PORT');
    const user = this.configService.get<string>('MAIL_USER');
    const pass = this.configService.get<string>('MAIL_PASS');

    if (!host || !port || !user || !pass) {
      throw new Error('Mail configuration is incomplete. Check MAIL_HOST, MAIL_PORT, MAIL_USER, and MAIL_PASS.');
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: this.configService.get<string>('MAIL_SECURE') === 'true', // true for 465, false for other ports
      auth: {
        user,
        pass,
      },
    });

    // Verify connection configuration
    this.transporter.verify((error, success) => {
      if (error) {
        console.error('Mail server connection error:', error);
      } else {
        console.log('Mail server is ready to send messages');
      }
    });
  }

  async sendEmail(to: string, subject: string, html: string) {
    const fromName = this.configService.get<string>('MAIL_FROM_NAME');
    const fromEmail = this.configService.get<string>('MAIL_FROM_EMAIL');

    if (!fromEmail) {
      throw new Error('MAIL_FROM_EMAIL is not configured.');
    }

    const mailOptions = {
      from: fromName ? `"${fromName}" <${fromEmail}>` : fromEmail,
      to,
      subject,
      html,
    };

    return this.transporter.sendMail(mailOptions);
  }
}