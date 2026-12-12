import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

const carSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  carClass: {
    type: String,
    enum: ["Эконом", "Комфорт", "Бизнес"],
    required: true
  },
  bodyType: {
    type: String,
    enum: ["Седан", "Хэтчбек", "Кроссовер", "Минивэн"],
    required: true
  },
  pricePerDay: { type: Number, required: true, min: 0 },
  imageNumber: { type: Number, required: true, min: 1, max: 16 },
  available: { type: Boolean, default: true }
}, { timestamps: true });

const Car = mongoose.model("Car", carSchema);

const cars = [
  { name: "Lada Azimut", carClass: "Эконом", bodyType: "Седан", pricePerDay: 12000, imageNumber: 1 },
  { name: "Mercedes-Benz", carClass: "Эконом", bodyType: "Седан", pricePerDay: 13000, imageNumber: 2 },
  { name: "Mercedes-Benz", carClass: "Эконом", bodyType: "Седан", pricePerDay: 13000, imageNumber: 3 },
  { name: "Gelly", carClass: "Эконом", bodyType: "Седан", pricePerDay: 14000, imageNumber: 4 },
  { name: "Volkswagen", carClass: "Эконом", bodyType: "Седан", pricePerDay: 12000, imageNumber: 5 },
  { name: "Hyundai ", carClass: "Комфорт", bodyType: "Кроссовер", pricePerDay: 16000, imageNumber: 6 },
  { name: "Mashina", carClass: "Комфорт", bodyType: "Кроссовер", pricePerDay: 12000, imageNumber: 7 },
  { name: "Toyota", carClass: "Комфорт", bodyType: "Кроссовер", pricePerDay: 19000, imageNumber: 8 },
  { name: "Gac", carClass: "Комфорт", bodyType: "Минивэн", pricePerDay: 15000, imageNumber: 9 },
  { name: "Wey", carClass: "Комфорт", bodyType: "Минивэн", pricePerDay: 12000, imageNumber: 10 },
  { name: "Kia", carClass: "Бизнес", bodyType: "Седан", pricePerDay: 18000, imageNumber: 11 },
  { name: "Kia", carClass: "Бизнес", bodyType: "Седан", pricePerDay: 17000, imageNumber: 12 },
  { name: "BG", carClass: "Бизнес", bodyType: "Кроссовер", pricePerDay: 19000, imageNumber: 13 },
  { name: "Mazda", carClass: "Бизнес", bodyType: "Седан", pricePerDay: 19000, imageNumber: 14 },
  { name: "Mercedes-Benz", carClass: "Бизнес", bodyType: "Кроссовер", pricePerDay: 12000, imageNumber: 15 },
  { name: "Mercedes-Benz", carClass: "Бизнес", bodyType: "Кроссовер", pricePerDay: 13000, imageNumber: 16 }
];

try {
  await mongoose.connect(process.env.MONGO_URI);

  await Car.bulkWrite(
    cars.map((car) => ({
      updateOne: {
        filter: { name: car.name },
        update: { $set: car },
        upsert: true
      }
    }))
  );

  console.log();
} catch (error) {
  console.error("Ошибка заполнения каталога:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}