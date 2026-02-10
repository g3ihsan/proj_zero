import { Test, TestingModule } from '@nestjs/testing';
import { UserLoginService, User } from './user-login.service';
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

  // ---------------- VALIDATE USER ----------------

  it('throws if password format invalid', async () => {
    await expect(
      service.validateUser('a@mail.com', 'short', { headers: {} } as any),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns null if user not found', async () => {
    userRepo.findOne.mockResolvedValue(null);

    const result = await service.validateUser(
      'a@mail.com',
      'ValidPass1',
      { headers: {} } as any,
    );

    expect(result).toBeNull();
  });

  it('throws if user inactive', async () => {
    userRepo.findOne.mockResolvedValue({ isActive: false });

    await expect(
      service.validateUser('a@mail.com', 'ValidPass1', { headers: {} } as any),
    ).rejects.toThrow(ForbiddenException);
  });

  it('throws if account locked', async () => {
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

  it('returns null and records failed attempt on wrong password', async () => {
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

  it('throws if supervisor logs in from desktop', async () => {
    const user = {
      password: 'hash',
      failedAttempts: 0,
      isActive: true,
      role: 4,
    };

    userRepo.findOne.mockResolvedValue(user);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    await expect(
      service.validateUser(
        'a@mail.com',
        'ValidPass1',
        { headers: { 'user-agent': 'Mozilla Desktop' } } as any,
      ),
    ).rejects.toThrow('mobile device');
  });

  it('returns user when credentials valid', async () => {
    const user = {
      password: 'hash',
      failedAttempts: 2,
      isActive: true,
      role: 2,
    };

    userRepo.findOne.mockResolvedValue(user);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    const result = await service.validateUser(
      'a@mail.com',
      'ValidPass1',
      { headers: { 'user-agent': 'android' } } as any,
    );

    expect(result).toBe(user);
    expect(userRepo.save).toHaveBeenCalled(); // reset attempts
  });

  // ---------------- TOKENS ----------------

  it('generates access token', () => {
    jwtService.sign.mockReturnValue('access123');

    const token = service.generateAccessToken({
      id: 1,
      email: 'a@mail.com',
      role: 2,
      Story_id: 'EMP-1',
      Comp_Story_id: 'COMP-1',
    } as any);

    expect(token).toBe('access123');
  });

  it('generates refresh token and stores hashed version', async () => {
    jwtService.sign.mockReturnValue('refresh123');
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashedRefresh');

    const token = await service.generateRefreshToken({ id: 1 } as any);

    expect(token).toBe('refresh123');
    expect(userRepo.update).toHaveBeenCalledWith(1, {
      refreshToken: 'hashedRefresh',
    });
  });

  it('login returns access and refresh tokens', async () => {
    jest.spyOn(service, 'generateAccessToken').mockReturnValue('access');
    jest.spyOn(service, 'generateRefreshToken').mockResolvedValue('refresh');

    const result = await service.login({} as any);

    expect(result).toEqual({ accessToken: 'access', refreshToken: 'refresh' });
  });

  // ---------------- REFRESH FLOW ----------------

  it('throws if refresh user not found', async () => {
    userRepo.findOne.mockResolvedValue(null);

    await expect(service.refreshToken(1, 'token')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws if refresh token invalid', async () => {
    userRepo.findOne.mockResolvedValue({ refreshToken: 'hash' });
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(service.refreshToken(1, 'wrong')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('returns new tokens when refresh valid', async () => {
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

  // ---------------- LOGOUT ----------------

  it('logout clears refresh token', async () => {
    const result = await service.logout(1);

    expect(userRepo.update).toHaveBeenCalledWith(1, { refreshToken: null });
    expect(result.message).toContain('Logged out');
  });

  // ---------------- DECODE ----------------

  it('decodeToken returns payload', () => {
    jwtService.decode.mockReturnValue({ sub: 1 });

    expect(service.decodeToken('abc')).toEqual({ sub: 1 });
  });

  it('decodeToken returns null if error', () => {
    jwtService.decode.mockImplementation(() => {
      throw new Error();
    });

    expect(service.decodeToken('bad')).toBeNull();
  });
});
