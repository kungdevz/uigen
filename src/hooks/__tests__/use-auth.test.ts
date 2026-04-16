import { describe, test, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useAuth } from "../use-auth";
import { signIn as signInAction, signUp as signUpAction } from "@/actions";
import { getAnonWorkData, clearAnonWork } from "@/lib/anon-work-tracker";
import { getProjects } from "@/actions/get-projects";
import { createProject } from "@/actions/create-project";
import { useRouter } from "next/navigation";

// Mock dependencies
vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
}));

vi.mock("@/actions", () => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
}));

vi.mock("@/lib/anon-work-tracker", () => ({
  getAnonWorkData: vi.fn(),
  clearAnonWork: vi.fn(),
}));

vi.mock("@/actions/get-projects", () => ({
  getProjects: vi.fn(),
}));

vi.mock("@/actions/create-project", () => ({
  createProject: vi.fn(),
}));

describe("useAuth", () => {
  const mockPush = vi.fn();
  const mockRouter = { push: mockPush };

  beforeEach(() => {
    vi.clearAllMocks();
    (useRouter as any).mockReturnValue(mockRouter);
  });

  describe("signIn", () => {
    test("successful sign in with anonymous work migrates work to new project", async () => {
      const mockAnonWork = {
        messages: [{ id: "1", role: "user", content: "Hello" }],
        fileSystemData: { "/App.jsx": { type: "file", content: "export default function App() {}" } },
      };

      const mockProject = {
        id: "anon-project-123",
        name: "Design from 10:30:00 AM",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(mockAnonWork);
      (createProject as any).mockResolvedValue(mockProject);

      const { result } = renderHook(() => useAuth());

      expect(result.current.isLoading).toBe(false);

      let authResult;
      await act(async () => {
        authResult = await result.current.signIn("test@example.com", "password123");
      });

      expect(result.current.isLoading).toBe(false);
      expect(authResult).toEqual({ success: true });
      expect(signInAction).toHaveBeenCalledWith("test@example.com", "password123");
      expect(getAnonWorkData).toHaveBeenCalled();
      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringContaining("Design from"),
        messages: mockAnonWork.messages,
        data: mockAnonWork.fileSystemData,
      });
      expect(clearAnonWork).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith("/anon-project-123");
    });

    test("successful sign in without anonymous work navigates to most recent project", async () => {
      const mockProjects = [
        { id: "project-1", name: "Recent Project", createdAt: new Date(), updatedAt: new Date() },
        { id: "project-2", name: "Old Project", createdAt: new Date(), updatedAt: new Date() },
      ];

      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue(mockProjects);

      const { result } = renderHook(() => useAuth());

      const authResult = await result.current.signIn("test@example.com", "password123");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(authResult).toEqual({ success: true });
      expect(getProjects).toHaveBeenCalled();
      expect(createProject).not.toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith("/project-1");
    });

    test("successful sign in with empty anonymous work navigates to most recent project", async () => {
      const emptyAnonWork = {
        messages: [],
        fileSystemData: {},
      };

      const mockProjects = [
        { id: "project-1", name: "Recent Project", createdAt: new Date(), updatedAt: new Date() },
      ];

      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(emptyAnonWork);
      (getProjects as any).mockResolvedValue(mockProjects);

      const { result } = renderHook(() => useAuth());

      const authResult = await result.current.signIn("test@example.com", "password123");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(authResult).toEqual({ success: true });
      expect(getProjects).toHaveBeenCalled();
      expect(createProject).not.toHaveBeenCalled();
      expect(clearAnonWork).not.toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith("/project-1");
    });

    test("successful sign in with no existing projects creates new project", async () => {
      const mockNewProject = {
        id: "new-project-456",
        name: "New Design #12345",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([]);
      (createProject as any).mockResolvedValue(mockNewProject);

      const { result } = renderHook(() => useAuth());

      const authResult = await result.current.signIn("test@example.com", "password123");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(authResult).toEqual({ success: true });
      expect(getProjects).toHaveBeenCalled();
      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringMatching(/^New Design #\d+$/),
        messages: [],
        data: {},
      });
      expect(mockPush).toHaveBeenCalledWith("/new-project-456");
    });

    test("failed sign in returns error and does not navigate", async () => {
      const errorResult = { success: false, error: "Invalid credentials" };

      (signInAction as any).mockResolvedValue(errorResult);

      const { result } = renderHook(() => useAuth());

      const authResult = await result.current.signIn("test@example.com", "wrongpassword");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(authResult).toEqual(errorResult);
      expect(getAnonWorkData).not.toHaveBeenCalled();
      expect(getProjects).not.toHaveBeenCalled();
      expect(createProject).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
    });

    test("loading state is true during sign in", async () => {
      let resolveSignIn: any;
      (signInAction as any).mockImplementation(
        () => new Promise((resolve) => { resolveSignIn = resolve; })
      );
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([]);
      (createProject as any).mockResolvedValue({ id: "project-1" });

      const { result } = renderHook(() => useAuth());

      expect(result.current.isLoading).toBe(false);

      let signInPromise: Promise<any>;
      act(() => {
        signInPromise = result.current.signIn("test@example.com", "password123");
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(true);
      });

      await act(async () => {
        resolveSignIn({ success: true });
        await signInPromise!;
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    test("loading state resets to false even if action throws error", async () => {
      (signInAction as any).mockRejectedValue(new Error("Network error"));

      const { result } = renderHook(() => useAuth());

      expect(result.current.isLoading).toBe(false);

      await expect(result.current.signIn("test@example.com", "password123")).rejects.toThrow(
        "Network error"
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    test("handles empty email and password", async () => {
      const errorResult = { success: false, error: "Email and password are required" };

      (signInAction as any).mockResolvedValue(errorResult);

      const { result } = renderHook(() => useAuth());

      const authResult = await result.current.signIn("", "");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(authResult).toEqual(errorResult);
      expect(mockPush).not.toHaveBeenCalled();
    });
  });

  describe("signUp", () => {
    test("successful sign up with anonymous work migrates work to new project", async () => {
      const mockAnonWork = {
        messages: [{ id: "1", role: "user", content: "Create a button" }],
        fileSystemData: { "/App.jsx": { type: "file", content: "export default function App() {}" } },
      };

      const mockProject = {
        id: "signup-project-789",
        name: "Design from 2:15:30 PM",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (signUpAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(mockAnonWork);
      (createProject as any).mockResolvedValue(mockProject);

      const { result } = renderHook(() => useAuth());

      const authResult = await result.current.signUp("newuser@example.com", "password123");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(authResult).toEqual({ success: true });
      expect(signUpAction).toHaveBeenCalledWith("newuser@example.com", "password123");
      expect(getAnonWorkData).toHaveBeenCalled();
      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringContaining("Design from"),
        messages: mockAnonWork.messages,
        data: mockAnonWork.fileSystemData,
      });
      expect(clearAnonWork).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith("/signup-project-789");
    });

    test("successful sign up without anonymous work creates new project", async () => {
      const mockNewProject = {
        id: "new-signup-project-101",
        name: "New Design #99999",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (signUpAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([]);
      (createProject as any).mockResolvedValue(mockNewProject);

      const { result } = renderHook(() => useAuth());

      const authResult = await result.current.signUp("newuser@example.com", "password123");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(authResult).toEqual({ success: true });
      expect(getProjects).toHaveBeenCalled();
      expect(createProject).toHaveBeenCalledWith({
        name: expect.stringMatching(/^New Design #\d+$/),
        messages: [],
        data: {},
      });
      expect(mockPush).toHaveBeenCalledWith("/new-signup-project-101");
    });

    test("failed sign up due to existing email returns error", async () => {
      const errorResult = { success: false, error: "Email already registered" };

      (signUpAction as any).mockResolvedValue(errorResult);

      const { result } = renderHook(() => useAuth());

      const authResult = await result.current.signUp("existing@example.com", "password123");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(authResult).toEqual(errorResult);
      expect(getAnonWorkData).not.toHaveBeenCalled();
      expect(getProjects).not.toHaveBeenCalled();
      expect(mockPush).not.toHaveBeenCalled();
    });

    test("failed sign up due to short password returns error", async () => {
      const errorResult = { success: false, error: "Password must be at least 8 characters" };

      (signUpAction as any).mockResolvedValue(errorResult);

      const { result } = renderHook(() => useAuth());

      const authResult = await result.current.signUp("user@example.com", "short");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(authResult).toEqual(errorResult);
      expect(mockPush).not.toHaveBeenCalled();
    });

    test("loading state is true during sign up", async () => {
      let resolveSignUp: any;
      (signUpAction as any).mockImplementation(
        () => new Promise((resolve) => { resolveSignUp = resolve; })
      );
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([]);
      (createProject as any).mockResolvedValue({ id: "project-1" });

      const { result } = renderHook(() => useAuth());

      expect(result.current.isLoading).toBe(false);

      let signUpPromise: Promise<any>;
      act(() => {
        signUpPromise = result.current.signUp("test@example.com", "password123");
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(true);
      });

      await act(async () => {
        resolveSignUp({ success: true });
        await signUpPromise!;
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    test("loading state resets to false even if action throws error", async () => {
      (signUpAction as any).mockRejectedValue(new Error("Database connection failed"));

      const { result } = renderHook(() => useAuth());

      await expect(result.current.signUp("test@example.com", "password123")).rejects.toThrow(
        "Database connection failed"
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });
  });

  describe("edge cases", () => {
    test("handles null anonymous work data correctly", async () => {
      const mockProjects = [
        { id: "project-1", name: "Project 1", createdAt: new Date(), updatedAt: new Date() },
      ];

      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue(mockProjects);

      const { result } = renderHook(() => useAuth());

      await result.current.signIn("test@example.com", "password123");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(clearAnonWork).not.toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith("/project-1");
    });

    test("handles projects query failure gracefully", async () => {
      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockRejectedValue(new Error("Database error"));

      const { result } = renderHook(() => useAuth());

      await expect(result.current.signIn("test@example.com", "password123")).rejects.toThrow(
        "Database error"
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    test("handles project creation failure gracefully", async () => {
      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([]);
      (createProject as any).mockRejectedValue(new Error("Failed to create project"));

      const { result } = renderHook(() => useAuth());

      await expect(result.current.signIn("test@example.com", "password123")).rejects.toThrow(
        "Failed to create project"
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    test("multiple simultaneous sign in calls maintain loading state", async () => {
      (signInAction as any).mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ success: true }), 50))
      );
      (getAnonWorkData as any).mockReturnValue(null);
      (getProjects as any).mockResolvedValue([]);
      (createProject as any).mockResolvedValue({ id: "project-1" });

      const { result } = renderHook(() => useAuth());

      let signIn1: Promise<any>;
      let signIn2: Promise<any>;

      act(() => {
        signIn1 = result.current.signIn("test1@example.com", "password123");
        signIn2 = result.current.signIn("test2@example.com", "password456");
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(true);
      });

      await act(async () => {
        await Promise.all([signIn1!, signIn2!]);
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    test("preserves anonymous work data structure when migrating", async () => {
      const complexAnonWork = {
        messages: [
          { id: "1", role: "user", content: "Create button" },
          { id: "2", role: "assistant", content: "Here's the button" },
        ],
        fileSystemData: {
          "/": { type: "directory" },
          "/App.jsx": { type: "file", content: "root component" },
          "/components": { type: "directory" },
          "/components/Button.jsx": { type: "file", content: "button component" },
        },
      };

      const mockProject = { id: "project-123" };

      (signInAction as any).mockResolvedValue({ success: true });
      (getAnonWorkData as any).mockReturnValue(complexAnonWork);
      (createProject as any).mockResolvedValue(mockProject);

      const { result } = renderHook(() => useAuth());

      await result.current.signIn("test@example.com", "password123");

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(createProject).toHaveBeenCalledWith({
        name: expect.any(String),
        messages: complexAnonWork.messages,
        data: complexAnonWork.fileSystemData,
      });
    });
  });

  describe("return value structure", () => {
    test("returns correct interface with all methods and state", () => {
      const { result } = renderHook(() => useAuth());

      expect(result.current).toHaveProperty("signIn");
      expect(result.current).toHaveProperty("signUp");
      expect(result.current).toHaveProperty("isLoading");
      expect(typeof result.current.signIn).toBe("function");
      expect(typeof result.current.signUp).toBe("function");
      expect(typeof result.current.isLoading).toBe("boolean");
    });

    test("isLoading defaults to false on initial render", () => {
      const { result } = renderHook(() => useAuth());

      expect(result.current.isLoading).toBe(false);
    });
  });
});
