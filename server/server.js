import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const { Schema } = mongoose;

const userSchema = new Schema({
  login: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  fullName: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String, required: true }
}, { timestamps: true });

const carSchema = new Schema({
  name: { type: String, required: true, unique: true },
  carClass: { type: String, required: true },
  bodyType: { type: String, required: true },
  pricePerDay: { type: Number, required: true },
  imageNumber: { type: Number, required: true },
  available: { type: Boolean, default: true }
}, { timestamps: true });

const orderSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  car: { type: Schema.Types.ObjectId, ref: "Car", required: true },
  startAt: { type: Date, required: true },
  pickup: { type: String, required: true },
  payment: { type: String, required: true },
  status: {
    type: String,
    enum: ["Новая", "Машина назначена", "Завершено"],
    default: "Новая"
  },
  review: {
    text: String,
    rating: Number,
    createdAt: Date
  }
}, { timestamps: true });

const User = mongoose.model("User", userSchema);
const Car = mongoose.model("Car", carSchema);
const Order = mongoose.model("Order", orderSchema);

function auth(req, res, next) {
  const token = req.headers.authorization?.replace("Bearer ", "");

  if (!token) {
    return res.status(401).json({ message: "Войдите в аккаунт" });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: "Сессия истекла, войдите снова" });
  }
}

function adminOnly(req, res, next) {
  if (!req.user.isAdmin) {
    return res.status(403).json({ message: "Доступ запрещён" });
  }
  next();
}

app.post("/api/auth/register", async (req, res) => {
  try {
    const { login, password, fullName, phone, email } = req.body;

    if (!/^[a-zA-Z0-9]{6,}$/.test(login || "")) {
      return res.status(400).json({
        message: "Логин: латиница и цифры, минимум 6 символов"
      });
    }

    if ((password || "").length < 8) {
      return res.status(400).json({
        message: "Пароль должен быть не короче 8 символов"
      });
    }

    if (!/^[А-Яа-яЁё\s-]+$/.test(fullName || "")) {
      return res.status(400).json({
        message: "Проверьте ФИО: используйте кириллицу"
      });
    }

    const digits = String(phone || "").replace(/\D/g, "");

    if (!/^(8|7)\d{10}$/.test(digits)) {
      return res.status(400).json({
        message: "Введите номер из 11 цифр, например 89507889834"
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "")) {
      return res.status(400).json({
        message: "Введите корректный email"
      });
    }

    if (await User.exists({ login })) {
      return res.status(409).json({
        message: "Этот логин уже занят"
      });
    }

    const normalizedPhone =
      `8(${digits.slice(1, 4)})${digits.slice(4, 7)}-${digits.slice(7, 9)}-${digits.slice(9, 11)}`;

    const user = await User.create({
      login,
      password: await bcrypt.hash(password, 10),
      fullName,
      phone: normalizedPhone,
      email
    });

    res.status(201).json({
      message: "Аккаунт создан",
      userId: user._id
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Этот логин уже занят" });
    }

    console.error("Ошибка регистрации:", error);
    res.status(500).json({ message: "Ошибка регистрации" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { login, password } = req.body;

    if (
      login === process.env.ADMIN_LOGIN &&
      password === process.env.ADMIN_PASSWORD
    ) {
      const token = jwt.sign(
        { id: "admin", login, isAdmin: true },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
      );

      return res.json({
        token,
        user: { login, isAdmin: true }
      });
    }

    const user = await User.findOne({ login });

    if (!user || !(await bcrypt.compare(password || "", user.password))) {
      return res.status(401).json({
        message: "Неверный логин или пароль"
      });
    }

    const token = jwt.sign(
      { id: user._id.toString(), login: user.login, isAdmin: false },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      user: {
        login: user.login,
        fullName: user.fullName,
        isAdmin: false
      }
    });
  } catch (error) {
    console.error("Ошибка авторизации:", error);
    res.status(500).json({ message: "Ошибка авторизации" });
  }
});

app.get("/api/cars", async (_req, res) => {
  try {
    const cars = await Car.find({ available: true }).sort({ name: 1 });
    res.json(cars);
  } catch (error) {
    console.error("Ошибка загрузки автомобилей:", error);
    res.status(500).json({
      message: "Не удалось загрузить автомобили"
    });
  }
});

app.get("/api/orders", auth, async (req, res) => {
  try {
    const filter = req.user.isAdmin ? {} : { user: req.user.id };

    const orders = await Order.find(filter)
      .populate("user", "fullName login phone email")
      .populate("car")
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (error) {
    console.error("Ошибка загрузки заявок:", error);
    res.status(500).json({
      message: "Не удалось загрузить заявки"
    });
  }
});

app.post("/api/orders", auth, async (req, res) => {
  try {
    if (req.user.isAdmin) {
      return res.status(403).json({
        message: "Администратор не может создать заявку"
      });
    }

    const { carId, startAt, pickup, payment } = req.body;

    if (!carId || !startAt || !pickup || !payment) {
      return res.status(400).json({
        message: "Заполните все поля заявки"
      });
    }

    const car = await Car.findOne({
      _id: carId,
      available: true
    });

    if (!car) {
      return res.status(404).json({
        message: "Автомобиль не найден или недоступен"
      });
    }

    const order = await Order.create({
      user: req.user.id,
      car: car._id,
      startAt,
      pickup,
      payment
    });

    await order.populate("car");
    res.status(201).json(order);
  } catch (error) {
    console.error("Ошибка создания заявки:", error);
    res.status(500).json({
      message: "Не удалось создать заявку"
    });
  }
});

app.patch("/api/orders/:id/status", auth, adminOnly, async (req, res) => {
  try {
    const statuses = ["Новая", "Машина назначена", "Завершено"];

    if (!statuses.includes(req.body.status)) {
      return res.status(400).json({
        message: "Некорректный статус"
      });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true, runValidators: true }
    )
      .populate("user", "fullName login phone email")
      .populate("car");

    if (!order) {
      return res.status(404).json({
        message: "Заявка не найдена"
      });
    }

    res.json(order);
  } catch (error) {
    console.error("Ошибка обновления статуса:", error);
    res.status(500).json({
      message: "Не удалось обновить заявку"
    });
  }
});

app.post("/api/orders/:id/review", auth, async (req, res) => {
  try {
    const { text, rating } = req.body;

    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user.id
    });

    if (!order) {
      return res.status(404).json({
        message: "Заявка не найдена"
      });
    }

    if (order.status !== "Завершено") {
      return res.status(400).json({
        message: "Отзыв доступен после завершения аренды"
      });
    }

    if (order.review?.text) {
      return res.status(400).json({
        message: "Отзыв уже оставлен"
      });
    }

    const numericRating = Number(rating);

    if (!text?.trim() || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({
        message: "Укажите текст отзыва и оценку от 1 до 5"
      });
    }

    order.review = {
      text: text.trim(),
      rating: numericRating,
      createdAt: new Date()
    };

    await order.save();
    await order.populate("car");

    res.json(order);
  } catch (error) {
    console.error("Ошибка сохранения отзыва:", error);
    res.status(500).json({
      message: "Не удалось сохранить отзыв"
    });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Сервер запущен на http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Ошибка подключения:", error.message);
    process.exit(1);
  });