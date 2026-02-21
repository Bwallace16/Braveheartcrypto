"""Simple command-line assistant agent.

Run:
    python assistant_agent.py
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime


@dataclass
class AssistantAgent:
    """A lightweight assistant that handles a few built-in tasks."""

    name: str = "Braveheart Assistant"

    def respond(self, user_input: str) -> str:
        text = user_input.strip()
        if not text:
            return "Please type a message so I can help."

        lower = text.lower()
        if lower in {"quit", "exit", "bye"}:
            return "Goodbye!"
        if "time" in lower:
            return f"Current local time is {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}"
        if lower.startswith("summarize:"):
            payload = text.split(":", 1)[1].strip()
            return self._summarize(payload)

        return (
            f"{self.name}: I heard '{text}'. "
            "I can tell the current time, summarize short text (use 'summarize: ...'), "
            "or exit with 'quit'."
        )

    def _summarize(self, text: str) -> str:
        if not text:
            return "Please provide text after 'summarize:'."

        sentences = [s.strip() for s in text.replace("\n", " ").split(".") if s.strip()]
        if not sentences:
            return "I couldn't find a sentence to summarize."

        first = sentences[0]
        return f"Summary: {first}."


def main() -> None:
    agent = AssistantAgent()
    print(f"{agent.name} ready. Type 'quit' to exit.")

    while True:
        try:
            user_input = input("You: ")
        except EOFError:
            break

        response = agent.respond(user_input)
        print(response)

        if response == "Goodbye!":
            break


if __name__ == "__main__":
    main()
