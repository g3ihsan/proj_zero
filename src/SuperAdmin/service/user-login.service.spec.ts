import { Test, TestingModule } from '@nestjs/testing';
import { UserLoginService } from './user-login.service';
import { User } from 'src/SuperAdmin/entity/user.entity';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

describe('UserLoginService', () => {
  let service: UserLoginService;
  let userRepo: any;
  let jwtService: any;
  let configService: any;

  beforeEach(async () => {
    userRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
    };

    jwtService = {
      sign: jest.fn(),
      decode: jest.fn(),
    };

    configService = {
      get: jest.fn().mockReturnValue('refresh_secret'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserLoginService,
        { provide: getRepositoryToken(User), useValue: userRepo },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<UserLoginService>(UserLoginService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ═══════════════════════════════════════════════════════════════
  // VALIDATE USER
  // ═══════════════════════════════════════════════════════════════
  describe('validateUser', () => {
    it('should throw BadRequestException if password format invalid', async () => {
      await expect(
        service.validateUser('a@mail.com', 'short', { headers: {} } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should return null if user not found', async () => {
      userRepo.findOne.mockResolvedValue(null);

      const result = await service.validateUser(
        'a@mail.com',
        'ValidPass1',
        { headers: {} } as any,
      );

      expect(result).toBeNull();
    });

    it('should throw ForbiddenException if user is inactive', async () => {
      userRepo.findOne.mockResolvedValue({ isActive: false });

      await expect(
        service.validateUser('a@mail.com', 'ValidPass1', { headers: {} } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException if account is locked', async () => {
      const future = new Date(Date.now() + 60000);
      userRepo.findOne.mockResolvedValue({
        lockUntil: future,
        failedAttempts: 0,
        isActive: true,
      });

      await expect(
        service.validateUser('a@mail.com', 'ValidPass1', { headers: {} } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should return null and record failed attempt on wrong password', async () => {
      const user = { password: 'hash', failedAttempts: 0, isActive: true };
      userRepo.findOne.mockResolvedValue(user);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      const result = await service.validateUser(
        'a@mail.com',
        'ValidPass1',
        { headers: {} } as any,
      );

      expect(result).toBeNull();
      expect(userRepo.save).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if supervisor (role 4) logs in from desktop browser', async () => {
      const user = { password: 'hash', failedAttempts: 0, isActive: true, role: 4 };
      userRepo.findOne.mockResolvedValue(user);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(
        service.validateUser(
          'a@mail.com',
          'ValidPass1',
          { headers: { 'user-agent': 'Mozilla/5.0 Windows Desktop' } } as any,
        ),
      ).rejects.toThrow('mobile device');
    });

    it('should allow supervisor (role 4) to login from mobile', async () => {
      const user = {
        password: 'hash',
        failedAttempts: 0,
        isActive: true,
        role: 4,
        Story_id: 'SUP-001',
        Comp_Story_id: 'COMP-001',
      };
      userRepo.findOne.mockResolvedValue(user);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.validateUser(
        'a@mail.com',
        'ValidPass1',
        { headers: { 'user-agent': 'android' } } as any,
      );

      expect(result).toBe(user);
    });

    it('should return user and reset failed attempts when credentials are valid', async () => {
      const user = {
        password: 'hash',
        failedAttempts: 2,
        isActive: true,
        role: 2,
        Story_id: 'COMP-001',
        Comp_Story_id: null,
      };
      userRepo.findOne.mockResolvedValue(user);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.validateUser(
        'a@mail.com',
        'ValidPass1',
        { headers: {} } as any,
      );

      expect(result).toBe(user);
      expect(userRepo.save).toHaveBeenCalled(); // resets failedAttempts
    });

    it('should lock account after 5 failed attempts', async () => {
      const user = { password: 'hash', failedAttempts: 4, isActive: true };
      userRepo.findOne.mockResolvedValue(user);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await service.validateUser('a@mail.com', 'ValidPass1', { headers: {} } as any);

      expect(userRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ failedAttempts: 5 }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // GENERATE ACCESS TOKEN
  // ═══════════════════════════════════════════════════════════════
  describe('generateAccessToken', () => {
    it('should sign JWT with correct payload including role_name', () => {
      jwtService.sign.mockReturnValue('access123');

      const user = {
        id: 1,
        email: 'admin@company.com',
        role: 2,
        Story_id: 'COMP-001',
        Comp_Story_id: null,
      } as any;

      const token = service.generateAccessToken(user);

      expect(token).toBe('access123');
      expect(jwtService.sign).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: 1,
          email: 'admin@company.com',
          role: 2,
          role_name: expect.any(String), // 'Company Admin'
          Story_id: 'COMP-001',
        }),
      );
    });

    it('should resolve correct role_name for each role number', () => {
      jwtService.sign.mockReturnValue('tok');

      const roleMap = [
        { role: 1, expected: 'Super Admin' },
        { role: 2, expected: 'Company Admin' },
        { role: 3, expected: 'Manager' },
        { role: 4, expected: 'Supervisor' },
      ];

      for (const { role, expected } of roleMap) {
        service.generateAccessToken({ id: 1, email: 'x@x.com', role, Story_id: 'X', Comp_Story_id: null } as any);
        const callArg = jwtService.sign.mock.calls.at(-1)[0];
        expect(callArg.role_name).toBe(expected);
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // GENERATE REFRESH TOKEN
  // ═══════════════════════════════════════════════════════════════
  describe('generateRefreshToken', () => {
    it('should sign refresh token and store hashed version in DB', async () => {
      jwtService.sign.mockReturnValue('refresh123');
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedRefresh');

      const token = await service.generateRefreshToken({ id: 1 } as any);

      expect(token).toBe('refresh123');
      expect(userRepo.update).toHaveBeenCalledWith(1, {
        refreshToken: 'hashedRefresh',
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // LOGIN
  // ═══════════════════════════════════════════════════════════════
  describe('login', () => {
    it('should return accessToken and refreshToken', async () => {
      jest.spyOn(service, 'generateAccessToken').mockReturnValue('access');
      jest.spyOn(service, 'generateRefreshToken').mockResolvedValue('refresh');

      const result = await service.login({} as any);

      expect(result).toEqual({ accessToken: 'access', refreshToken: 'refresh' });
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // REFRESH TOKEN
  // ═══════════════════════════════════════════════════════════════
  describe('refreshToken', () => {
    it('should throw UnauthorizedException if user not found', async () => {
      userRepo.findOne.mockResolvedValue(null);

      await expect(service.refreshToken(1, 'token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException if refresh token is invalid', async () => {
      userRepo.findOne.mockResolvedValue({ refreshToken: 'hash' });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.refreshToken(1, 'wrong')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should return new tokens when refresh token is valid', async () => {
      const user = { id: 1, refreshToken: 'hash' };
      userRepo.findOne.mockResolvedValue(user);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      jest.spyOn(service, 'login').mockResolvedValue({
        accessToken: 'newA',
        refreshToken: 'newR',
      });

      const result = await service.refreshToken(1, 'valid');

      expect(result).toEqual({ accessToken: 'newA', refreshToken: 'newR' });
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // LOGOUT
  // ═══════════════════════════════════════════════════════════════
  describe('logout', () => {
    it('should clear the refresh token in DB', async () => {
      const result = await service.logout(1);

      expect(userRepo.update).toHaveBeenCalledWith(1, { refreshToken: null });
      expect(result.message).toContain('Logged out');
    });
  });

  // ═══════════════════════════════════════════════════════════════
  // DECODE TOKEN
  // ═══════════════════════════════════════════════════════════════
  describe('decodeToken', () => {
    it('should return decoded payload', () => {
      jwtService.decode.mockReturnValue({ sub: 1 });

      expect(service.decodeToken('abc')).toEqual({ sub: 1 });
    });

    it('should return null on error', () => {
      jwtService.decode.mockImplementation(() => {
        throw new Error();
      });

      expect(service.decodeToken('bad')).toBeNull();
    });
  });
});