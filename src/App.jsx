import React, { useState } from "react";
import "./App.css";

export default function App() {
  const [expression, setExpression] = useState("");
  const [result, setResult] = useState("");
  const [isEvaluated, setIsEvaluated] = useState(false);

  const isOperator = (char) => ["+", "-", "×", "÷"].includes(char);

  // คำนวณสมการอย่างปลอดภัย
  const calculateResult = (expr) => {
    try {
      if (!expr) return "";
      let sanitized = expr.replace(/×/g, "*").replace(/÷/g, "/");

      if (!/^[0-9+\-*/. ]+$/.test(sanitized)) return "Error";

      const calc = new Function(`return ${sanitized}`)();
      if (!isFinite(calc) || isNaN(calc)) return "Error";

      const formattedResult = Number(Math.round(calc + "e12") + "e-12");
      return String(formattedResult);
    } catch {
      return "Error";
    }
  };

  // จัดการการกดปุ่มตัวเลขและเครื่องหมาย
  const handleInput = (val) => {
    if (isEvaluated) {
      if (isOperator(val)) {
        setExpression(result + val);
        setIsEvaluated(false);
      } else {
        setExpression(val);
        setResult("");
        setIsEvaluated(false);
      }
      return;
    }

    const lastChar = expression.slice(-1);

    if (isOperator(val) && isOperator(lastChar)) {
      setExpression((prev) => prev.slice(0, -1) + val);
      return;
    }

    if (val === ".") {
      const parts = expression.split(/[+\-×÷]/);
      const currentNumber = parts[parts.length - 1];
      if (currentNumber.includes(".")) return;
      if (currentNumber === "") {
        setExpression((prev) => prev + "0.");
        return;
      }
    }

    setExpression((prev) => prev + val);
  };

  // คำนวณ % สำหรับตัวเลขก้อนล่าสุด
  const handlePercentage = () => {
    if (!expression) return;
    try {
      const parts = expression.split(/([+\-×÷])/);
      const lastNumber = parts[parts.length - 1];

      if (!lastNumber || isNaN(lastNumber)) return;

      const percentValue = String(Number(lastNumber) / 100);
      parts[parts.length - 1] = percentValue;

      setExpression(parts.join(""));
    } catch {
      // ignore
    }
  };

  const handleClear = () => {
    setExpression("");
    setResult("");
    setIsEvaluated(false);
  };

  const handleDelete = () => {
    if (isEvaluated) {
      handleClear();
      return;
    }
    setExpression((prev) => prev.slice(0, -1));
  };

  const handleEqual = () => {
    if (!expression) return;
    const res = calculateResult(expression);
    setResult(res);
    setIsEvaluated(true);
  };

  return (
    <div className="container">
      <div className="calculator-card">
        <div className="header">
          <span className="badge">BASIC MODE</span>
          <span className="title">Web Calculator</span>
        </div>

        <div className="screen">
          <div className="expression-text">{expression || "0"}</div>
          <div className="result-text">{result ? `= ${result}` : ""}</div>
        </div>

        <div className="grid">
          <button className="btn btn-action" onClick={handleClear}>
            AC
          </button>
          <button className="btn btn-action" onClick={handleDelete}>
            ⌫
          </button>
          <button className="btn btn-action" onClick={handlePercentage}>
            %
          </button>
          <button className="btn btn-operator" onClick={() => handleInput("÷")}>
            ÷
          </button>

          <button className="btn" onClick={() => handleInput("7")}>
            7
          </button>
          <button className="btn" onClick={() => handleInput("8")}>
            8
          </button>
          <button className="btn" onClick={() => handleInput("9")}>
            9
          </button>
          <button className="btn btn-operator" onClick={() => handleInput("×")}>
            ×
          </button>

          <button className="btn" onClick={() => handleInput("4")}>
            4
          </button>
          <button className="btn" onClick={() => handleInput("5")}>
            5
          </button>
          <button className="btn" onClick={() => handleInput("6")}>
            6
          </button>
          <button className="btn btn-operator" onClick={() => handleInput("-")}>
            -
          </button>

          <button className="btn" onClick={() => handleInput("1")}>
            1
          </button>
          <button className="btn" onClick={() => handleInput("2")}>
            2
          </button>
          <button className="btn" onClick={() => handleInput("3")}>
            3
          </button>
          <button className="btn btn-operator" onClick={() => handleInput("+")}>
            +
          </button>

          <button className="btn btn-zero" onClick={() => handleInput("0")}>
            0
          </button>
          <button className="btn" onClick={() => handleInput(".")}>
            .
          </button>
          <button className="btn btn-equal" onClick={handleEqual}>
            =
          </button>
        </div>
      </div>
    </div>
  );
}
