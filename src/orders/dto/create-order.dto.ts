import { IsInt, Min, Max, Matches, IsString, IsNotEmpty, IsEmail, IsMongoId } from 'class-validator';
export class CreateOrderDto {
 @IsMongoId() userId!: string;
 @IsEmail() guestEmail!: string;
 @IsInt() @Min(1) roomId!: number;
 @Matches(/^\d{4}-\d{2}-\d{2}$/) checkIn!: string;
 @Matches(/^\d{4}-\d{2}-\d{2}$/) checkOut!: string;
 @IsInt() @Min(1) @Max(12) guests!: number;
 @IsString() @IsNotEmpty() guestName!: string;
}
