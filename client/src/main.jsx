import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Check,
  ClipboardList,
  LogOut,
  Plus,
  Star,
  UserRound,
  X
} from "lucide-react";
import { carImages } from "./media/cars";
import logo from "./media/logo.png";
import "./style.css";

const API = "http://localhost:5000/api";

async function request(path, token = "", options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Произошла ошибка");
  }

  return data;
}

function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });
  const [cars, setCars] = useState([]);
  const [activeCarIndex, setActiveCarIndex] = useState(0);
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState("home");
  const [modal, setModal] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    status: "",
    carClass: "",
    date: ""
  });

  const isAdmin = Boolean(user?.isAdmin);

  function flash(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  }

  async function loadCars() {
    try {
      setCars(await request("/cars"));
    } catch (error) {
      flash(error.message);
    }
  }

  async function loadOrders() {
    if (!token) return;

    try {
      setOrders(await request("/orders", token));
    } catch (error) {
      flash(error.message);
    }
  }

  useEffect(() => {
    loadCars();
  }, []);

  useEffect(() => {
    loadOrders();
  }, [token]);

  useEffect(() => {
    if (cars.length < 2) return;

    const timer = window.setInterval(() => {
      setActiveCarIndex((index) => (index + 1) % cars.length);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [cars.length]);

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
    setOrders([]);
    setPage("home");
  }

  async function submitAuth(event, register) {
    event.preventDefault();
    setLoading(true);

    const body = Object.fromEntries(
      new FormData(event.currentTarget).entries()
    );

    try {
      if (register) {
        await request("/auth/register", "", {
          method: "POST",
          body: JSON.stringify(body)
        });

        flash("Аккаунт создан. Теперь войдите.");
        setModal("login");
      } else {
        const result = await request("/auth/login", "", {
          method: "POST",
          body: JSON.stringify(body)
        });

        localStorage.setItem("token", result.token);
        localStorage.setItem("user", JSON.stringify(result.user));
        setToken(result.token);
        setUser(result.user);
        setModal("");
        setPage(result.user.isAdmin ? "orders" : "home");
        flash("Вы вошли в аккаунт");
      }
    } catch (error) {
      flash(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function submitOrder(event) {
    event.preventDefault();
    setLoading(true);

    const body = Object.fromEntries(
      new FormData(event.currentTarget).entries()
    );

    try {
      await request("/orders", token, {
        method: "POST",
        body: JSON.stringify(body)
      });

      await loadOrders();
      setModal("");
      flash("Заявка отправлена");
    } catch (error) {
      flash(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function updateStatus(id, status) {
    try {
      await request(`/orders/${id}/status`, token, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });

      await loadOrders();
      flash("Статус обновлён");
    } catch (error) {
      flash(error.message);
    }
  }

  async function submitReview(event, id) {
    event.preventDefault();

    const data = Object.fromEntries(
      new FormData(event.currentTarget).entries()
    );

    try {
      await request(`/orders/${id}/review`, token, {
        method: "POST",
        body: JSON.stringify({
          text: data.text,
          rating: Number(data.rating)
        })
      });

      await loadOrders();
      flash("Спасибо за отзыв!");
    } catch (error) {
      flash(error.message);
    }
  }

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const statusMatches =
        !filters.status || order.status === filters.status;
      const classMatches =
        !filters.carClass || order.car?.carClass === filters.carClass;
      const dateMatches =
        !filters.date ||
        new Date(order.startAt).toISOString().slice(0, 10) === filters.date;

      return statusMatches && classMatches && dateMatches;
    });
  }, [orders, filters]);

  const featuredCar = cars[activeCarIndex] || cars[0];

  return (
    <div className="app">
      <header className="header">
        <button
          className="brand"
          onClick={() => setPage("home")}
          aria-label="На главную"
        >
          <img className="brand-logo" src={logo} alt="Логотип АвтоЗаказ" />
          <span>АвтоЗаказ</span>
        </button>

        <nav>
          <button
            className={page === "home" ? "nav-link active" : "nav-link"}
            onClick={() => setPage("home")}
          >
            Автомобили
          </button>

          {token && (
            <button
              className={page === "orders" ? "nav-link active" : "nav-link"}
              onClick={() => setPage("orders")}
            >
              {isAdmin ? "Все заявки" : "Мои заявки"}
            </button>
          )}
        </nav>

        <div className="account">
          {user ? (
            <>
              <span className="user-name">
                <UserRound size={16} />
                {user.fullName || "Администратор"}
              </span>
              <button
                className="plain-button"
                onClick={logout}
                aria-label="Выйти"
              >
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <>
              <button
                className="plain-button"
                onClick={() => setModal("login")}
              >
                Войти
              </button>
              <button
                className="button button-small"
                onClick={() => setModal("register")}
              >
                Регистрация
              </button>
            </>
          )}
        </div>
      </header>

      <main>
        {page === "home" && (
          <>
            <section className="hero">
              <div className="hero-text">
                <div className="eyebrow">АРЕНДА БЕЗ ЛИШНИХ ЗАБОТ</div>
                <h1>
                  Ваша поездка начинается <em>здесь.</em>
                </h1>
                <p>
                  Подберите автомобиль для поездки, выходных или встреч.
                </p>
                <button
                  className="button"
                  onClick={() =>
                    token ? setModal("order") : setModal("login")
                  }
                >
                  Выбрать автомобиль <ArrowRight size={17} />
                </button>

                <div className="hero-stats">
                  <span><b>{cars.length}</b> моделей</span>
                  <span><b>24/7</b> поддержка</span>
                  <span><b>5.0</b> рейтинг</span>
                </div>
              </div>

              {featuredCar && (
                <div className="hero-image-wrap">
                  <img
                    src={carImages[featuredCar.imageNumber]}
                    alt={featuredCar.name}
                  />
                  <div className="hero-car-label">
                    <b>{featuredCar.name}</b>
                    <span>
                      {featuredCar.pricePerDay.toLocaleString("ru-RU")} ₽/сутки
                    </span>
                  </div>
                </div>
              )}
            </section>

            <section className="catalog">
              <div className="section-title">
                <div>
                  <div className="eyebrow">ВЫБЕРИТЕ СВОЮ МАШИНУ</div>
                  <h2>Автомобили</h2>
                </div>

                {token && !isAdmin && (
                  <button
                    className="button button-small"
                    onClick={() => setModal("order")}
                  >
                    <Plus size={15} /> Оформить заявку
                  </button>
                )}
              </div>

              <div className="car-grid">
                {cars.map((car) => (
                  <article className="car-card" key={car._id}>
                    <div className="car-photo">
                      <img
                        src={carImages[car.imageNumber]}
                        alt={car.name}
                        loading="lazy"
                      />
                      <span className="badge">{car.carClass}</span>
                    </div>

                    <div className="car-info">
                      <h3>{car.name}</h3>
                      <p>{car.bodyType}</p>
                      <div className="price">
                        <b>{car.pricePerDay.toLocaleString("ru-RU")} ₽</b>
                        <span>/ сутки</span>
                      </div>
                    </div>

                    <button
                      className="card-button"
                      onClick={() =>
                        token ? setModal("order") : setModal("login")
                      }
                    >
                      Забронировать <ArrowRight size={15} />
                    </button>
                  </article>
                ))}
              </div>

              {cars.length === 0 && (
                <p className="empty">
                  Загрузка каталога или пока нет автомобилей.
                </p>
              )}
            </section>
          </>
        )}

        {page === "orders" && (
          <section className="orders-section">
            <div className="section-title">
              <div>
                <div className="eyebrow">
                  {isAdmin ? "ПАНЕЛЬ АДМИНИСТРАТОРА" : "ВАШИ ПОЕЗДКИ"}
                </div>
                <h2>{isAdmin ? "Заявки клиентов" : "Мои заявки"}</h2>
              </div>

              {!isAdmin && (
                <button
                  className="button button-small"
                  onClick={() => setModal("order")}
                >
                  <Plus size={15} /> Новая заявка
                </button>
              )}
            </div>

            {isAdmin && (
              <div className="filters">
                <select
                  value={filters.status}
                  onChange={(e) =>
                    setFilters({ ...filters, status: e.target.value })
                  }
                >
                  <option value="">Все статусы</option>
                  <option>Новая</option>
                  <option>Машина назначена</option>
                  <option>Завершено</option>
                </select>

                <select
                  value={filters.carClass}
                  onChange={(e) =>
                    setFilters({ ...filters, carClass: e.target.value })
                  }
                >
                  <option value="">Все классы</option>
                  <option>Эконом</option>
                  <option>Комфорт</option>
                  <option>Бизнес</option>
                </select>

                <input
                  type="date"
                  value={filters.date}
                  onChange={(e) =>
                    setFilters({ ...filters, date: e.target.value })
                  }
                />
              </div>
            )}

            {filteredOrders.length === 0 ? (
              <div className="empty">
                <ClipboardList size={30} />
                <h3>Заявок пока нет</h3>
                <p>Созданные заявки появятся здесь.</p>
              </div>
            ) : (
              <div className="orders-grid">
                {filteredOrders.map((order) => (
                  <article className="order-card" key={order._id}>
                    <div className="order-top">
                      <span className="status">{order.status}</span>
                      <small>№ {order._id.slice(-6).toUpperCase()}</small>
                    </div>

                    <div className="order-car">
                      {order.car && (
                        <img
                          src={carImages[order.car.imageNumber]}
                          alt={order.car.name}
                        />
                      )}
                      <div>
                        <h3>{order.car?.name || "Автомобиль"}</h3>
                        <p>
                          {order.car?.carClass} · {order.car?.bodyType}
                        </p>
                      </div>
                    </div>

                    {order.user && (
                      <p className="customer">
                        {order.user.fullName} · {order.user.phone}
                      </p>
                    )}

                    <p>
                      <b>Начало:</b>{" "}
                      {new Date(order.startAt).toLocaleString("ru-RU")}
                    </p>
                    <p><b>Получение:</b> {order.pickup}</p>
                    <p><b>Оплата:</b> {order.payment}</p>

                    {isAdmin && (
                      <label className="status-control">
                        Статус заявки
                        <select
                          value={order.status}
                          onChange={(e) =>
                            updateStatus(order._id, e.target.value)
                          }
                        >
                          <option>Новая</option>
                          <option>Машина назначена</option>
                          <option>Завершено</option>
                        </select>
                      </label>
                    )}

                    {!isAdmin &&
                      order.status === "Завершено" &&
                      !order.review?.text && (
                        <form
                          className="review-form"
                          onSubmit={(e) => submitReview(e, order._id)}
                        >
                          <label>
                            Оценка
                            <select name="rating" defaultValue="5">
                              <option value="5">5 — отлично</option>
                              <option value="4">4 — хорошо</option>
                              <option value="3">3 — нормально</option>
                              <option value="2">2 — плохо</option>
                              <option value="1">1 — очень плохо</option>
                            </select>
                          </label>
                          <textarea
                            name="text"
                            placeholder="Ваш отзыв"
                            required
                            maxLength="1000"
                          />
                          <button className="button button-small">
                            <Star size={14} /> Отправить отзыв
                          </button>
                        </form>
                      )}

                    {order.review?.text && (
                      <p className="review">
                        <Star size={14} /> {order.review.text}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer>АвтоЗаказ.Удобная аренда автомобилей.</footer>

      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal("");
          }}
        >
          <section className="modal">
            <button
              className="close"
              onClick={() => setModal("")}
              aria-label="Закрыть"
            >
              <X size={19} />
            </button>

            {modal === "login" && (
              <>
                <div className="eyebrow">С ВОЗВРАЩЕНИЕМ</div>
                <h2>Войти в аккаунт</h2>
                <form
                  className="form"
                  onSubmit={(e) => submitAuth(e, false)}
                >
                  <label>
                    Логин
                    <input
                      name="login"
                      required
                      minLength="6"
                      autoComplete="username"
                    />
                  </label>
                  <label>
                    Пароль
                    <input
                      name="password"
                      required
                      type="password"
                      autoComplete="current-password"
                    />
                  </label>
                  <button className="button" disabled={loading}>
                    {loading ? "Загрузка..." : "Войти"} <ArrowRight size={16} />
                  </button>
                </form>
                <p className="switch">
                  Ещё не зарегистрированы?{" "}
                  <button onClick={() => setModal("register")}>
                    Регистрация
                  </button>
                </p>
              </>
            )}

            {modal === "register" && (
              <>
                <div className="eyebrow">Создайте Аккаунт</div>
                <h2>Регистрация</h2>
                <form
                  className="form"
                  onSubmit={(e) => submitAuth(e, true)}
                >
                  <label>
                    ФИО
                    <input
                      name="fullName"
                      required
                      pattern="[А-Яа-яЁё\s-]+"
                      placeholder="Иванов Иван Иванович"
                    />
                  </label>

                  <label>
                    Логин
                    <input
                      name="login"
                      required
                      minLength="6"
                      pattern="[A-Za-z0-9]+"
                    />
                  </label>

                  <label>
                    Телефон
                    <input
                      name="phone"
                      type="tel"
                      required
                      inputMode="numeric"
                      pattern="[0-9()+\-\s]{11,18}"
                      title="Введите номер"
                      placeholder="89507889834"
                    />
                  </label>

                  <label>
                    Email
                    <input name="email" type="email" required />
                  </label>

                  <label>
                    Пароль
                    <input
                      name="password"
                      type="password"
                      required
                      minLength="8"
                      autoComplete="new-password"
                    />
                  </label>

                  <button className="button" disabled={loading}>
                    {loading ? "Создание аккаунта" : "Создать аккаунт"}
                    <ArrowRight size={16} />
                  </button>
                </form>
                <p className="switch">
                  Уже зарегистрированы?{" "}
                  <button onClick={() => setModal("login")}>Войти</button>
                </p>
              </>
            )}

            {modal === "order" && (
              <>
                <div className="eyebrow">БРОНИРОВАНИЕ</div>
                <h2>Новая заявка</h2>
                <form className="form" onSubmit={submitOrder}>
                  <label>
                    Автомобиль
                    <select name="carId" required defaultValue="">
                      <option value="" disabled>Выберите автомобиль</option>
                      {cars.map((car) => (
                        <option key={car._id} value={car._id}>
                          {car.name} — {car.carClass}, {car.bodyType} —{" "}
                          {car.pricePerDay.toLocaleString("ru-RU")} ₽/сутки
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Дата и время начала
                    <input
                      name="startAt"
                      type="datetime-local"
                      min={new Date().toISOString().slice(0, 16)}
                      required
                    />
                  </label>

                  <label>
                    Способ получения
                    <select name="pickup" required>
                      <option value="Самовывоз">Самовывоз из пункта выдачи</option>
                      <option value="Доставка по адресу">Доставка по адресу</option>
                    </select>
                  </label>

                  <label>
                    Способ оплаты
                    <select name="payment" required>
                      <option value="При получении">При получении</option>
                      <option value="Переводом по СБП">Переводом по СБП</option>
                    </select>
                  </label>

                  <button className="button" disabled={loading}>
                    {loading ? "Отправка..." : "Отправить заявку"}
                    <ArrowRight size={16} />
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}

      {notice && (
        <div className="toast">
          <span><Check size={14} /></span>
          {notice}
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
``