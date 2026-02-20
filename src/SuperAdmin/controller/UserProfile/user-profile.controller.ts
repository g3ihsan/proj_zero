import {
  Controller,
  Get,
  UseGuards,
  Request,
  NotFoundException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { JwtUser } from 'src/jwt/jwt-user.type';
import { UserProfileService } from 'src/SuperAdmin/service/UserProfile/user-profile.service';

@Controller('user-profile')
@UseGuards(JwtAuthGuard)
export class UserProfileController {
  private readonly logger = new Logger(UserProfileController.name);

  constructor(private readonly userProfileService: UserProfileService) {}

  @Get('me')
  async getMyProfile(@Request() req: { user: JwtUser }) {
    const { story_id } = req.user;

    try {
      const profile = await this.userProfileService.findByStoryId(story_id);

      return {
        success: true,
        statusCode: 200,
        message: 'Profile fetched successfully',
        data: {
          storyId: profile.Story_id,
          name: profile.name,
          email: profile.email,
          phone: profile.phone ?? null,
          role: profile.role,
          compStoryId: profile.Comp_Story_id ?? null,
        },
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new NotFoundException(
          `Profile not found for the authenticated user (story_id: ${story_id})`,
        );
      }
      this.logger.error(`Failed to fetch profile for ${story_id}: ${error.message}`);
      throw new InternalServerErrorException('Failed to fetch user profile');
    }
  }
}