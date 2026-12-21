const readline = require("readline");
const bcrypt = require("bcrypt");
const db = require("./db");
const { MAX_ADMIN_COUNT, canCreateAdmin } = require("./adminLimit");

const input = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise((resolve) => input.question(question, resolve));
}

function askPassword() {
    input.close();

    if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
        return Promise.reject(
            new Error("Admin setup requires an interactive terminal.")
        );
    }

    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdout.write("Admin password (minimum 12 characters): ");

    return new Promise((resolve, reject) => {
        let password = "";

        const finish = (callback, value) => {
            process.stdin.removeListener("keypress", onKeypress);
            process.stdin.setRawMode(false);
            process.stdin.pause();
            process.stdout.write("\n");
            callback(value);
        };

        const onKeypress = (character, key) => {
            if (key.ctrl && key.name === "c") {
                finish(reject, new Error("Admin setup cancelled."));
            } else if (key.name === "return") {
                finish(resolve, password);
            } else if (key.name === "backspace") {
                password = Array.from(password).slice(0, -1).join("");
            } else if (character && !key.ctrl && !key.meta) {
                password += character;
            }
        };

        process.stdin.on("keypress", onKeypress);
    });
}

async function createAdmin() {
    try {
        const currentAdminCount = await new Promise((resolve, reject) => {
            db.query(
                "SELECT COUNT(*) AS total FROM teachers WHERE role = 'admin'",
                (error, results) => {
                    if (error) {
                        return reject(error);
                    }

                    resolve(Number(results[0]?.total || 0));
                }
            );
        });

        if (currentAdminCount >= MAX_ADMIN_COUNT) {
            console.log(
                `Admin limit reached. Currently ${currentAdminCount} of ${MAX_ADMIN_COUNT} admin accounts are in use.`
            );
            throw new Error(`Only ${MAX_ADMIN_COUNT} admin accounts are allowed.`);
        }

        const name = (await ask("Admin name: ")).trim();
        const email = (await ask("Admin recovery email: ")).trim().toLowerCase();
        const username = (await ask("Admin username: ")).trim();
        const password = await askPassword();

        if (
            !name ||
            name.length > 100 ||
            !email ||
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            !username ||
            username.length > 50
        ) {
            throw new Error("Name, valid recovery email, and username are required and must fit the database columns.");
        }

        if (
            password.length < 12 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            throw new Error(
                "Password must be at least 12 characters and no more than 72 UTF-8 bytes."
            );
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        if (!canCreateAdmin(currentAdminCount)) {
            throw new Error(`Admin limit reached. Only ${MAX_ADMIN_COUNT} admin accounts are allowed.`);
        }

        await new Promise((resolve, reject) => {
            db.query(
                `INSERT INTO teachers (name, email, username, password, role)
                 VALUES (?, ?, ?, ?, 'admin')`,
                [name, email, username, hashedPassword],
                (error) => {
                    if (error) {
                        if (error.code === "ER_DUP_ENTRY") {
                            return reject(new Error("That username is already in use."));
                        }

                        return reject(error);
                    }

                    resolve();
                }
            );
        });

        console.log(`Admin account "${username}" created successfully.`);
    } finally {
        if (!input.closed) {
            input.close();
        }

        await new Promise((resolve, reject) => {
            db.end((error) => error ? reject(error) : resolve());
        });
    }
}

createAdmin().catch((error) => {
    console.error("Could not create admin account:", error.message);
    process.exitCode = 1;
});
